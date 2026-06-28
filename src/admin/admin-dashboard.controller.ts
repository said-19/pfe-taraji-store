import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CartAbandonmentService } from '../commerce/cart-abandonment.service';
import { OrdersService } from '../commerce/orders.service';
import { WishlistService } from '../commerce/wishlist.service';
import { RoleType } from '../users/schemas/enums';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './guards/roles.guard';

@Controller('admin/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RoleType.ADMIN)
export class AdminDashboardController {
  constructor(
    private readonly orders: OrdersService,
    private readonly wishlists: WishlistService,
    private readonly cartAbandon: CartAbandonmentService,
  ) {}

  @Get('summary')
  async summary() {
    const [
      revenue7,
      revenue30,
      revenue90,
      recentOrders,
      bestSkus,
      revenueDaily,
      statusCounts,
      wishlistSnapshot,
      cartAbandonments,
    ] = await Promise.all([
      this.orders.revenueLastDays(7),
      this.orders.revenueLastDays(30),
      this.orders.revenueLastDays(90),
      this.orders.findRecent(8),
      this.orders.bestSellingSkus(8),
      this.orders.revenueSubtotalByDayLastDays(90),
      this.orders.orderStatusCountsLastDays(30),
      this.wishlists.listForAdmin(400),
      this.cartAbandon.listForAdmin(30),
    ]);
    const wishlistSkuCount = new Map<
      string,
      { title: string; count: number }
    >();
    const wishlistUsers = new Set<string>();
    for (const w of wishlistSnapshot.rows) {
      const sku = String(w.sku ?? '').trim();
      if (!sku) continue;
      const userKey = `${String(w.userEmail ?? '').trim()}#${String(w.userName ?? '').trim()}`;
      if (userKey !== '#') wishlistUsers.add(userKey);
      const prev = wishlistSkuCount.get(sku);
      if (!prev) {
        wishlistSkuCount.set(sku, {
          title: String(w.productTitle ?? sku),
          count: 1,
        });
      } else {
        prev.count += 1;
      }
    }
    const wishlistTopSkus = [...wishlistSkuCount.entries()]
      .map(([sku, v]) => ({ sku, title: v.title, count: v.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    return {
      revenue30,
      revenuePeriods: {
        p7: revenue7,
        p30: revenue30,
        p90: revenue90,
      },
      recentOrders,
      bestSkus,
      revenueDaily,
      statusCounts,
      wishlists: wishlistSnapshot.rows,
      wishlistStats: {
        total: wishlistSnapshot.rows.length,
        uniqueUsers: wishlistUsers.size,
        uniqueProducts: wishlistSkuCount.size,
        topSkus: wishlistTopSkus,
      },
      cartAbandonments,
    };
  }
}
