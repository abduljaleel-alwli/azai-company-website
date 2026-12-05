
import { Request, Response } from 'express';
import prisma from '../../models/prisma.js';

// DTO / Resource Resource Transformer (Principle of Least Privilege & OWASP API Data Leakage Prevention)
export function formatClientOrderDTO(order: any) {
  if (!order) return null;
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentGateway: order.paymentGateway,
    subtotal: order.subtotal ?? 0,
    discountAmount: order.discountAmount ?? 0,
    historicalShippingFee: order.historicalShippingFee ?? 0,
    historicalTax: order.historicalTax ?? 0,
    grandTotal: order.grandTotal ?? 0,
    city: order.city || null,
    address: order.address || null,
    phone: order.phone || null,
    createdAt: order.createdAt,
    items: Array.isArray(order.items) ? order.items.map((item: any) => ({
      id: item.id,
      itemType: item.itemType || 'PRODUCT',
      courseId: item.courseId || null,
      quantity: item.quantity,
      historicalItemPrice: item.historicalItemPrice ?? item.price ?? 0,
      product: item.product ? {
        id: item.product.id,
        name: item.product.name,
        image: item.product.image || null
      } : null,
      course: item.course ? {
        id: item.course.id,
        title: item.course.title,
        thumbnailUrl: item.course.thumbnail || null,
        slug: item.course.slug || null
      } : null
    })) : []
  };
}

export const getMyOrders = async (req: any, res: Response) => {
  try {
    // 1. Validate authenticated user context (Zero Trust)
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // 2. Setup server-side pagination & filtering
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(req.query.limit as string) || 10));
    const statusFilter = req.query.status as string;

    const skip = (page - 1) * limit;

    // Secure Data Isolation: verify order ownership BEFORE query
    const whereClause: any = { userId: req.user.id };

    if (statusFilter && statusFilter !== 'ALL') {
       if (statusFilter === 'DELIVERING') {
         whereClause.status = { in: ['DELIVERING', 'SHIPPED'] };
       } else {
         whereClause.status = statusFilter;
       }
    }

    // Principle of Least Privilege: Selective Eager Loading
    const [orders, totalOrders] = await Promise.all([
      prisma.order.findMany({
        where: whereClause,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          paymentGateway: true,
          subtotal: true,
          discountAmount: true,
          historicalShippingFee: true,
          historicalTax: true,
          createdAt: true,
          grandTotal: true,
          city: true,
          address: true,
          phone: true,
          items: {
            select: {
              id: true,
              quantity: true,
              historicalItemPrice: true,
              itemType: true,
              courseId: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  image: true
                }
              },
              course: {
                select: {
                  id: true,
                  title: true,
                  thumbnail: true,
                  slug: true
                }
              }
            }
          }
        }
      }),
      prisma.order.count({ where: whereClause })
    ]);

    // Apply DTO Transformation layer
    const sanitizedOrders = orders.map(formatClientOrderDTO);

    res.json({
      orders: sanitizedOrders,
      pagination: {
        total: totalOrders,
        page,
        limit,
        totalPages: Math.ceil(totalOrders / limit) || 1
      }
    });
  } catch (error) {
    console.error("GET /api/client/orders/my error:", error);
    res.status(500).json({ error: "Server error" });
  }
};

export const cancelOrder = async (req: any, res: Response) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { id } = req.params;
    
    // Secure Data Isolation: verify order ownership BEFORE manipulation
    const order = await prisma.order.findFirst({ where: { id, userId: req.user.id } });
    
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status !== 'PENDING') return res.status(400).json({ error: 'Cannot cancel order' });

    // Principle of Least Privilege: selective update & return
    const updated = await prisma.order.update({
      where: { id },
      data: { status: 'CANCELLED' },
      select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          paymentGateway: true,
          subtotal: true,
          discountAmount: true,
          historicalShippingFee: true,
          historicalTax: true,
          createdAt: true,
          grandTotal: true,
          city: true,
          address: true,
          phone: true,
          items: {
            select: {
              id: true,
              quantity: true,
              historicalItemPrice: true,
              itemType: true,
              courseId: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  image: true
                }
              },
              course: {
                select: {
                  id: true,
                  title: true,
                  thumbnail: true,
                  slug: true
                }
              }
            }
          }
      }
    });

    res.json(formatClientOrderDTO(updated));
  } catch (error) {
    console.error("PUT /api/client/orders/:id/cancel error:", error);
    res.status(500).json({ error: "Server error" });
  }
};
