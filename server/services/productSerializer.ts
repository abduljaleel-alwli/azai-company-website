import { Request } from "express";
import jwt from "jsonwebtoken";
import prisma from "../models/prisma.js";
import { SECURITY_CONFIG } from "../config/security.config.js";

export type RoleType = "CLIENT" | "SUPER_ADMIN" | (string & {});

/**
 * Returns the set of property names that a given user role is permitted to access/see.
 * Enforces strict Role-Based Property Access Control (RBAC).
 */
export function getUserAllowedFields(userRole: RoleType, isApproved: boolean): Set<string> {
  const allowed = new Set([
    "id",
    "name",
    "description",
    "categoryId",
    "category",
    "sku",
    "stock",
    "price",
    "image",
    "isFeatured",
    "isOffer",
    "isFeaturedOffer",
    "offerPrice",
    "specialPrice",
    "createdAt",
    "updatedAt"
  ]);

  if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
    // Admin has full visibility over supplier costs and internal metadata
    allowed.add("cost");
    allowed.add("isArchived");
  }

  return allowed;
}

/**
 * Returns Prisma select configuration for database queries.
 * Prevents over-fetching unauthorized properties at the ORM layer (Defense-in-Depth).
 */
export function getProductSelectFields(userRole: RoleType, isApproved: boolean) {
  const baseSelect: Record<string, any> = {
    id: true,
    name: true,
    description: true,
    categoryId: true,
    category: {
      select: { id: true, name: true }
    },
    sku: true,
    stock: true,
    price: true,
    image: true,
    isFeatured: true,
    isOffer: true,
    isFeaturedOffer: true,
    offerPrice: true,
    createdAt: true,
    updatedAt: true,
  };

  if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
    baseSelect.cost = true;
    baseSelect.isArchived = true;
  }

  return baseSelect;
}

/**
 * Enterprise Product DTO Serializer (OWASP API Security: Data Exposure & BOPLA Prevention).
 * Masks sensitive product fields and dynamically projects prices per authorization level.
 */
export function formatProductDTO(
  p: any,
  userRole: RoleType = "CLIENT",
  isApproved: boolean = false,
  requestedFields?: string[]
): Record<string, any> | null {
  if (!p) return null;

  let roleBasePrice = p.price;

  // Determine whether an offer is configured for this product
  const isOfferConfigured = Boolean(
    p.isOffer ||
    p.isFeaturedOffer ||
    p.offerPrice != null
  );

  let roleOfferPrice: number | null = null;
  if (isOfferConfigured) {
    roleOfferPrice = p.offerPrice ?? null;
  }

  // An offer price is valid ONLY if it is strictly lower than the role base price
  const hasValidOffer = roleOfferPrice !== null && roleOfferPrice > 0 && roleOfferPrice < roleBasePrice;
  const effectiveOfferPrice = hasValidOffer ? roleOfferPrice : null;

  // Construct Base Public DTO payload
  const fullDto: Record<string, any> = {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    categoryId: p.categoryId ?? null,
    category: p.category ? { id: p.category.id, name: p.category.name } : null,
    sku: p.sku ?? null,
    stock: p.stock ?? 0,
    price: roleBasePrice,
    image: p.image ?? null,
    isFeatured: Boolean(p.isFeatured),
    isOffer: isOfferConfigured || hasValidOffer,
    isFeaturedOffer: Boolean(p.isFeaturedOffer),
    offerPrice: effectiveOfferPrice,
    createdAt: p.createdAt,
  };

  if (effectiveOfferPrice !== null) {
    fullDto.specialPrice = effectiveOfferPrice;
  } else if ((userRole === "SUPER_ADMIN" || userRole === "ADMIN") && p.offerPrice != null) {
    fullDto.specialPrice = p.offerPrice;
  }

  // Attach role-authorized tier properties strictly according to RBAC
  if (userRole === "SUPER_ADMIN" || userRole === "ADMIN") {
    fullDto.cost = p.cost ?? null;
    fullDto.isArchived = p.isArchived ?? false;
    fullDto.updatedAt = p.updatedAt;
  }

  // Whitelisted Dynamic Field Projection Layer (API Query Splitting)
  if (requestedFields && requestedFields.length > 0) {
    const allowedFields = getUserAllowedFields(userRole, isApproved);
    const projected: Record<string, any> = { id: fullDto.id };

    for (const rawField of requestedFields) {
      const fieldKey = rawField.trim();
      // Block prototype pollution & restrict projection strictly to role-allowed keys
      if (
        fieldKey &&
        fieldKey !== "__proto__" &&
        fieldKey !== "constructor" &&
        allowedFields.has(fieldKey) &&
        fieldKey in fullDto
      ) {
        projected[fieldKey] = fullDto[fieldKey];
      }
    }
    return projected;
  }

  return fullDto;
}

/**
 * Array wrapper for formatProductDTO
 */
export function formatProductListDTO(
  products: any[],
  userRole: RoleType = "CLIENT",
  isApproved: boolean = false,
  requestedFields?: string[]
): Record<string, any>[] {
  if (!Array.isArray(products)) return [];
  return products
    .map((p) => formatProductDTO(p, userRole, isApproved, requestedFields))
    .filter((dto): dto is Record<string, any> => dto !== null);
}

/**
 * Extract authenticated user context for pricing and field visibility without throwing error if missing
 */
export async function extractUserForPricing(req: Request) {
  let userRole: RoleType = "CLIENT";
  let isApproved = false;

  if ((req as any).user?.role) {
    return {
      userRole: (req as any).user.role as RoleType,
      isApproved: Boolean((req as any).user.isApproved)
    };
  }

  const authHeader = req.headers["authorization"];
  const token = (authHeader && authHeader.split(" ")[1]) || (req.query?.token as string);

  if (token) {
    try {
      const decoded = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET) as any;
      if (decoded && decoded.id) {
        const user = await prisma.user.findUnique({
          where: { id: decoded.id },
          select: { role: true, isApproved: true, accountStatus: true }
        });
        if (user && user.accountStatus !== "BANNED" && user.accountStatus !== "SUSPENDED") {
          userRole = user.role;
          isApproved = user.isApproved;
        }
      }
    } catch {
      // Ignored: fallback to CLIENT
    }
  }

  return { userRole, isApproved };
}
