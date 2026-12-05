import { useState, useRef, useCallback } from "react";
import * as tus from "tus-js-client";
import { fetchApi } from "@client/services/api";

export interface BunnyUploadOptions {
  title?: string;
  folder?: string;
  tags?: string;
  libraryId?: string;
}

export interface BunnyUploadState {
  isUploading: boolean;
  isPaused: boolean;
  progress: number; // 0 to 100
  bytesUploaded: number;
  bytesTotal: number;
  speedMbps: number; // MB/s
  etaSeconds: number; // seconds remaining
  status: "idle" | "initiating" | "uploading" | "paused" | "processing" | "completed" | "error";
  error: string | null;
  assetId: string | null;
  videoId: string | null;
  libraryId: string | null;
  asset: any | null;
}

export function useBunnyUploader() {
  const [state, setState] = useState<BunnyUploadState>({
    isUploading: false,
    isPaused: false,
    progress: 0,
    bytesUploaded: 0,
    bytesTotal: 0,
    speedMbps: 0,
    etaSeconds: 0,
    status: "idle",
    error: null,
    assetId: null,
    videoId: null,
    libraryId: null,
    asset: null,
  });

  const uploadRef = useRef<tus.Upload | null>(null);
  const lastTimeRef = useRef<number>(0);
  const lastBytesRef = useRef<number>(0);

  const reset = useCallback(() => {
    if (uploadRef.current) {
      uploadRef.current.abort();
      uploadRef.current = null;
    }
    setState({
      isUploading: false,
      isPaused: false,
      progress: 0,
      bytesUploaded: 0,
      bytesTotal: 0,
      speedMbps: 0,
      etaSeconds: 0,
      status: "idle",
      error: null,
      assetId: null,
      videoId: null,
      libraryId: null,
      asset: null,
    });
  }, []);

  const cancelUpload = useCallback(() => {
    if (uploadRef.current) {
      uploadRef.current.abort(true);
      uploadRef.current = null;
    }
    setState((prev) => ({
      ...prev,
      isUploading: false,
      isPaused: false,
      status: "idle",
      error: "تم إلغاء عملية الرفع من قبل المستخدم",
    }));
  }, []);

  const pauseUpload = useCallback(() => {
    if (uploadRef.current) {
      uploadRef.current.abort();
      setState((prev) => ({
        ...prev,
        isUploading: false,
        isPaused: true,
        status: "paused",
      }));
    }
  }, []);

  const resumeUpload = useCallback(() => {
    if (uploadRef.current) {
      lastTimeRef.current = Date.now();
      uploadRef.current.start();
      setState((prev) => ({
        ...prev,
        isUploading: true,
        isPaused: false,
        status: "uploading",
      }));
    }
  }, []);

  const startUpload = useCallback(async (file: File, options: BunnyUploadOptions = {}) => {
    try {
      reset();
      setState((prev) => ({
        ...prev,
        isUploading: true,
        status: "initiating",
        error: null,
      }));

      // Step 1: Initiate Direct Upload on Backend Proxy to receive presigned signature
      const initData = await fetchApi("/admin/domain/lms/assets/direct-upload-init", {
        method: "POST",
        _skipCache: true,
        body: JSON.stringify({
          title: options.title || file.name.replace(/\.[^/.]+$/, ""),
          folder: options.folder || "general",
          tags: options.tags || "",
          libraryId: options.libraryId,
        }),
      });
      const { assetId, videoId, libraryId, endpoint, headers, asset } = initData;

      setState((prev) => ({
        ...prev,
        assetId,
        videoId,
        libraryId,
        asset,
        status: "uploading",
      }));

      lastTimeRef.current = Date.now();
      lastBytesRef.current = 0;

      // Build clean TUS headers - Bunny Stream rejects requests containing both AccessKey AND AuthorizationSignature
      const expVal = String(headers?.AuthorizationExpire || headers?.AuthorizationExpiration || "");
      const tusHeaders: Record<string, string> = headers?.AuthorizationSignature
        ? {
            AuthorizationSignature: headers.AuthorizationSignature,
            AuthorizationExpire: expVal,
            AuthorizationExpiration: expVal,
            VideoId: videoId,
            LibraryId: String(libraryId),
          }
        : {
            AccessKey: headers?.AccessKey || "",
            VideoId: videoId,
            LibraryId: String(libraryId),
          };

      // Step 2: Initialize TUS Client Upload
      const upload = new tus.Upload(file, {
        endpoint: endpoint || "https://video.bunnycdn.com/tusupload",
        retryDelays: [0, 3000, 5000, 10000, 20000],
        headers: tusHeaders,
        metadata: {
          filename: file.name,
          filetype: file.type,
          title: options.title || file.name,
        },
        chunkSize: 5 * 1024 * 1024, // 5MB Chunk Size for optimal browser performance
        onError: (error) => {
          console.error("[TUS Direct Upload Error]:", error);
          let rawErrorMsg = error?.message || "حدث خطأ أثناء نقل بيانات الفيديو إلى Bunny Stream";
          if (rawErrorMsg.includes("401")) {
            rawErrorMsg = "فشل التوثيق لدى Bunny Stream (401 Unauthorized). يرجى التحقق من صحة مفتاح API ورقم المكتبة المعرفين في إعدادات مشغل الفيديو VaaS.";
          }
          setState((prev) => ({
            ...prev,
            isUploading: false,
            status: "error",
            error: rawErrorMsg,
          }));
        },
        onProgress: (bytesUploaded, bytesTotal) => {
          const now = Date.now();
          const timeDiff = (now - lastTimeRef.current) / 1000; // seconds
          const bytesDiff = bytesUploaded - lastBytesRef.current;

          let speedMbps = 0;
          let etaSeconds = 0;

          if (timeDiff > 0.5) {
            const bytesPerSec = bytesDiff / timeDiff;
            speedMbps = Number((bytesPerSec / (1024 * 1024)).toFixed(2));
            const remainingBytes = bytesTotal - bytesUploaded;
            etaSeconds = bytesPerSec > 0 ? Math.ceil(remainingBytes / bytesPerSec) : 0;

            lastTimeRef.current = now;
            lastBytesRef.current = bytesUploaded;
          }

          const pct = bytesTotal > 0 ? Math.floor((bytesUploaded / bytesTotal) * 100) : 0;

          setState((prev) => ({
            ...prev,
            bytesUploaded,
            bytesTotal,
            progress: pct,
            speedMbps: speedMbps > 0 ? speedMbps : prev.speedMbps,
            etaSeconds: etaSeconds >= 0 ? etaSeconds : prev.etaSeconds,
          }));
        },
        onSuccess: async () => {
          setState((prev) => ({
            ...prev,
            progress: 100,
            status: "processing",
          }));

          // Step 3: Notify backend that TUS transfer completed to trigger metadata sync
          try {
            const completeData = await fetchApi("/admin/domain/lms/assets/direct-upload-complete", {
              method: "POST",
              _skipCache: true,
              body: JSON.stringify({
                assetId,
                videoId,
                libraryId,
              }),
            });
            setState((prev) => ({
              ...prev,
              isUploading: false,
              status: "completed",
              asset: completeData?.asset || prev.asset,
            }));
          } catch (e) {
            setState((prev) => ({
              ...prev,
              isUploading: false,
              status: "completed",
            }));
          }
        },
      });

      uploadRef.current = upload;
      upload.start();
    } catch (err: any) {
      console.error("[useBunnyUploader Error]:", err);
      setState((prev) => ({
        ...prev,
        isUploading: false,
        status: "error",
        error: err.message || "فشل الرفع المباشر إلى Bunny Stream",
      }));
    }
  }, [reset]);

  return {
    ...state,
    startUpload,
    pauseUpload,
    resumeUpload,
    cancelUpload,
    reset,
  };
}
