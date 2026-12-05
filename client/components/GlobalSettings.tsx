import React, { useEffect } from 'react';
import { useStore } from '@client/context/StoreContext';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@client/context/AuthContext';
import { UserRole } from '@shared/types';
import { MonitorOff } from 'lucide-react';

export const GlobalSettings: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { settings } = useStore();
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (settings) {
      const faviconUrl = settings.favicon || '/favicon.ico';

      // 1. Update or create standard favicon link
      let linkFavicon = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (linkFavicon) {
        if (linkFavicon.getAttribute('href') !== faviconUrl) {
          linkFavicon.setAttribute('href', faviconUrl);
        }
      } else {
        linkFavicon = document.createElement('link');
        linkFavicon.rel = 'icon';
        linkFavicon.href = faviconUrl;
        document.head.appendChild(linkFavicon);
      }

      // 2. Update or create shortcut icon link
      let linkShortcut = document.querySelector('link[rel="shortcut icon"]') as HTMLLinkElement | null;
      if (linkShortcut) {
        if (linkShortcut.getAttribute('href') !== faviconUrl) {
          linkShortcut.setAttribute('href', faviconUrl);
        }
      } else {
        linkShortcut = document.createElement('link');
        linkShortcut.rel = 'shortcut icon';
        linkShortcut.href = faviconUrl;
        document.head.appendChild(linkShortcut);
      }

      // 3. Update or create apple-touch-icon link
      let linkApple = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
      if (linkApple) {
        if (linkApple.getAttribute('href') !== faviconUrl) {
          linkApple.setAttribute('href', faviconUrl);
        }
      } else {
        linkApple = document.createElement('link');
        linkApple.rel = 'apple-touch-icon';
        linkApple.href = faviconUrl;
        document.head.appendChild(linkApple);
      }

      // 4. Update Theme Color & CSS variables
      if (settings.themePrimaryColor) {
        document.documentElement.style.setProperty('--theme-base', settings.themePrimaryColor);
        let metaTheme = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
        if (metaTheme) {
          metaTheme.setAttribute('content', settings.themePrimaryColor);
        } else {
          metaTheme = document.createElement('meta');
          metaTheme.name = 'theme-color';
          metaTheme.content = settings.themePrimaryColor;
          document.head.appendChild(metaTheme);
        }
      }
    }
  }, [settings?.favicon, settings?.themePrimaryColor]);

  // Google Analytics & FB Pixel injection (simplified for preview, normally you'd use a tag manager or proper injection library)
  useEffect(() => {
    if (settings?.googleAnalyticsId) {
      if (!window.document.getElementById('ga-script')) {
        const script1 = document.createElement('script');
        script1.id = 'ga-script';
        script1.src = `https://www.googletagmanager.com/gtag/js?id=${settings.googleAnalyticsId}`;
        script1.async = true;
        document.head.appendChild(script1);
        
        const script2 = document.createElement('script');
        script2.id = 'ga-script-exec';
        script2.innerHTML = `
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${settings.googleAnalyticsId}');
        `;
        document.head.appendChild(script2);
      }
    }
    
    // FB Pixel Injection
    if (settings?.facebookPixelId) {
      if (!window.document.getElementById('fb-script')) {
        const script = document.createElement('script');
        script.id = 'fb-script';
        script.innerHTML = `
          !function(f,b,e,v,n,t,s)
          {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
          n.callMethod.apply(n,arguments):n.queue.push(arguments)};
          if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
          n.queue=[];t=b.createElement(e);t.async=!0;
          t.src=v;s=b.getElementsByTagName(e)[0];
          s.parentNode.insertBefore(t,s)}(window, document,'script',
          'https://connect.facebook.net/en_US/fbevents.js');
          fbq('init', '${settings.facebookPixelId}');
          fbq('track', 'PageView');
        `;
        document.head.appendChild(script);
      }
    }
  }, [settings?.googleAnalyticsId, settings?.facebookPixelId]);

  // Maintenance mode handling
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isAdminUser = user?.role === UserRole.SUPER_ADMIN || user?.role === UserRole.ADMIN;

  if (settings?.maintenanceMode && !isAdminRoute && !isAdminUser) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <MonitorOff className="w-20 h-20 text-red-500 mb-6" />
        <h1 className="text-3xl font-bold text-slate-900 mb-4">الموقع تحت الصيانة</h1>
        <p className="text-slate-500 text-lg max-w-md">{settings.maintenanceMessage || 'نعتذر، الموقع تحت الصيانة ونعود لكم قريباً'}</p>
        <button onClick={() => window.location.reload()} className="mt-8 px-6 py-2 border border-slate-300 text-slate-700 rounded hover:bg-slate-200 transition-colors">تحديث الصفحة</button>
      </div>
    );
  }

  return <>{children}</>;
};
