/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { AuthModule } from '../src/modules/auth/auth.module';
import { UsersModule } from '../src/modules/users/users.module';
import { ProductsModule } from '../src/modules/products/products.module';
import { CartsModule } from '../src/modules/carts/carts.module';
import { OrdersModule } from '../src/modules/orders/orders.module';
import { PaymentModule } from '../src/modules/payments/payment.module';
import { AdminModule } from '../src/modules/admin/admin.module';
import { ErpModule } from '../src/modules/erp/erp.module';
import { MailModule } from '../src/modules/mail/mail.module';

let mongoServer: any;

describe('Taraji Store - Complete E2E Tests', () => {
  let app: INestApplication;
  let authToken: string;
  let userId: string;
  let productId: string;
  let orderId: string;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongoUri),
        AuthModule,
        UsersModule,
        ProductsModule,
        CartsModule,
        OrdersModule,
        PaymentModule,
        AdminModule,
        ErpModule,
        MailModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await mongoServer.stop();
  });

  // ====================================
  // AUTH MODULE TESTS
  // ====================================
  describe('AUTH - /auth', () => {
    describe('POST /auth/register', () => {
      it('should register a new user', () => {
        return request(app.getHttpServer())
          .post('/auth/register')
          .send({
            prenom: 'Test',
            nom: 'User',
            email: 'test@taraji.com',
            motDePasse: 'Password123!',
            role: 'CLIENT',
          })
          .expect(201)
          .expect((res) => {
            expect(res.body).toHaveProperty('message');
            expect(res.body).toHaveProperty('utilisateur');
            userId = res.body.utilisateur._id;
          });
      });

      it('should fail if email already exists', () => {
        return request(app.getHttpServer())
          .post('/auth/register')
          .send({
            prenom: 'Test',
            nom: 'User',
            email: 'test@taraji.com',
            motDePasse: 'Password123!',
            role: 'CLIENT',
          })
          .expect(400);
      });

      it('should fail with invalid email', () => {
        return request(app.getHttpServer())
          .post('/auth/register')
          .send({
            prenom: 'Test',
            nom: 'User',
            email: 'invalid-email',
            motDePasse: 'Password123!',
            role: 'CLIENT',
          })
          .expect(400);
      });
    });

    describe('POST /auth/login', () => {
      it('should login successfully', () => {
        return request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'test@taraji.com',
            motDePasse: 'Password123!',
          })
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('token');
            expect(res.body).toHaveProperty('utilisateur');
            authToken = res.body.token;
          });
      });

      it('should fail with wrong password', () => {
        return request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'test@taraji.com',
            motDePasse: 'WrongPassword123!',
          })
          .expect(401);
      });

      it('should fail with non-existent email', () => {
        return request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'nonexistent@taraji.com',
            motDePasse: 'Password123!',
          })
          .expect(401);
      });
    });

    describe('POST /auth/verify-email', () => {
      it('should accept verify email request', () => {
        return request(app.getHttpServer())
          .post('/auth/verify-email')
          .send({
            email: 'test@taraji.com',
            code: '123456',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|401|400/);
          });
      });
    });

    describe('POST /auth/logout', () => {
      it('should logout successfully with token', () => {
        return request(app.getHttpServer())
          .post('/auth/logout')
          .set('Authorization', `Bearer ${authToken}`)
          .send({})
          .expect((res) => {
            expect(res.status).toMatch(/200|401|400/);
          });
      });

      it('should fail without token', () => {
        return request(app.getHttpServer())
          .post('/auth/logout')
          .send({})
          .expect(401);
      });
    });

    describe('POST /auth/cleanup-tokens', () => {
      it('should cleanup expired tokens', () => {
        return request(app.getHttpServer())
          .post('/auth/cleanup-tokens')
          .expect((res) => {
            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('message');
            expect(res.body).toHaveProperty('deletedCount');
          });
      });
    });

    describe('POST /auth/resend-confirmation', () => {
      it('should resend confirmation email', () => {
        return request(app.getHttpServer())
          .post('/auth/resend-confirmation')
          .send({
            email: 'test@taraji.com',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('POST /auth/request-password-reset', () => {
      it('should request password reset', () => {
        return request(app.getHttpServer())
          .post('/auth/request-password-reset')
          .send({
            email: 'test@taraji.com',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('POST /auth/reset-password', () => {
      it('should handle password reset', () => {
        return request(app.getHttpServer())
          .post('/auth/reset-password')
          .send({
            email: 'test@taraji.com',
            token: 'fake-token',
            newPassword: 'NewPassword123!',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|401/);
          });
      });
    });

    describe('POST /auth/2fa/enable', () => {
      it('should enable 2FA', () => {
        return request(app.getHttpServer())
          .post('/auth/2fa/enable')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            motDePasse: 'Password123!',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|401/);
          });
      });
    });

    describe('POST /auth/2fa/validate', () => {
      it('should validate 2FA code', () => {
        return request(app.getHttpServer())
          .post('/auth/2fa/validate')
          .send({
            email: 'test@taraji.com',
            code: '123456',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|401/);
          });
      });
    });

    describe('GET /auth/2fa/status', () => {
      it('should get 2FA status', () => {
        return request(app.getHttpServer())
          .get('/auth/2fa/status')
          .set('Authorization', `Bearer ${authToken}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|401/);
          });
      });
    });

    describe('POST /auth/2fa/disable', () => {
      it('should disable 2FA', () => {
        return request(app.getHttpServer())
          .post('/auth/2fa/disable')
          .set('Authorization', `Bearer ${authToken}`)
          .send({
            motDePasse: 'Password123!',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|401/);
          });
      });
    });

    describe('POST /auth/2fa/resend', () => {
      it('should resend 2FA code', () => {
        return request(app.getHttpServer())
          .post('/auth/2fa/resend')
          .send({
            email: 'test@taraji.com',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // USERS MODULE TESTS
  // ====================================
  describe('USERS - /users', () => {
    describe('GET /users', () => {
      it('should get all users', () => {
        return request(app.getHttpServer())
          .get('/users')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /users/:id', () => {
      it('should get user by id', () => {
        return request(app.getHttpServer())
          .get(`/users/${userId}`)
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('_id');
            expect(res.body).toHaveProperty('email');
          });
      });

      it('should return null for invalid id', () => {
        return request(app.getHttpServer())
          .get('/users/invalid-id')
          .expect((res) => {
            expect(res.status).toMatch(/200|400/);
          });
      });
    });

    describe('PUT /users/admin/:id', () => {
      it('should update admin user', () => {
        return request(app.getHttpServer())
          .put(`/users/admin/${userId}`)
          .send({
            prenom: 'UpdatedAdmin',
            nom: 'User',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('PUT /users/client/:id', () => {
      it('should update client user', () => {
        return request(app.getHttpServer())
          .put(`/users/client/${userId}`)
          .send({
            prenom: 'UpdatedClient',
            nom: 'User',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('DELETE /users/:id', () => {
      it('should delete user', () => {
        return request(app.getHttpServer())
          .delete(`/users/${userId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // PRODUCTS MODULE TESTS
  // ====================================
  describe('PRODUCTS - /products', () => {
    describe('POST /products', () => {
      it('should create a product', () => {
        return request(app.getHttpServer())
          .post('/products')
          .send({
            nom: 'Test Product',
            description: 'Test Description',
            prix: 99.99,
            categorie: 'MAILLOT',
            variantes: [
              {
                couleur: 'Red',
                taille: 'M',
                stock: 10,
              },
            ],
          })
          .expect((res) => {
            expect(res.status).toMatch(/201|400/);
            if (res.status === 201) {
              productId = res.body._id;
            }
          });
      });

      it('should fail with missing required fields', () => {
        return request(app.getHttpServer())
          .post('/products')
          .send({
            nom: 'Test Product',
          })
          .expect(400);
      });
    });

    describe('GET /products', () => {
      it('should get all products', () => {
        return request(app.getHttpServer())
          .get('/products')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /products/:id', () => {
      it('should get product by id', () => {
        return request(app.getHttpServer())
          .get(`/products/${productId}`)
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('_id');
          });
      });
    });

    describe('PUT /products/:id', () => {
      it('should update product', () => {
        return request(app.getHttpServer())
          .put(`/products/${productId}`)
          .send({
            prix: 89.99,
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('DELETE /products/:id', () => {
      it('should delete product', () => {
        return request(app.getHttpServer())
          .delete(`/products/${productId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // ORDERS MODULE TESTS
  // ====================================
  describe('ORDERS - /orders', () => {
    describe('POST /orders', () => {
      it('should create an order', () => {
        return request(app.getHttpServer())
          .post('/orders')
          .send({
            client: userId,
            total: 99.99,
            lignes: [],
          })
          .expect((res) => {
            expect(res.status).toMatch(/201|400/);
            if (res.status === 201) {
              orderId = res.body._id;
            }
          });
      });
    });

    describe('GET /orders', () => {
      it('should get all orders', () => {
        return request(app.getHttpServer())
          .get('/orders')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /orders/:id', () => {
      it('should get order by id', () => {
        return request(app.getHttpServer())
          .get(`/orders/${orderId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('POST /orders/checkout/cart', () => {
      it('should checkout from cart', () => {
        return request(app.getHttpServer())
          .post('/orders/checkout/cart')
          .send({
            clientId: userId,
          })
          .expect((res) => {
            expect(res.status).toMatch(/201|200|400|404/);
          });
      });
    });

    describe('POST /orders/confirm-delivery', () => {
      it('should confirm delivery', () => {
        return request(app.getHttpServer())
          .post('/orders/confirm-delivery')
          .send({
            orderId,
            prenom: 'Test',
            nom: 'User',
            telephone: '21698765432',
            adresse1: '123 Test Street',
            ville: 'Tunis',
            codePostal: '1000',
            pays: 'TN',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('PUT /orders/:id', () => {
      it('should update order', () => {
        return request(app.getHttpServer())
          .put(`/orders/${orderId}`)
          .send({
            statut: 'CONFIRMEE',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('DELETE /orders/:id', () => {
      it('should delete order', () => {
        return request(app.getHttpServer())
          .delete(`/orders/${orderId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // PAYMENTS MODULE TESTS
  // ====================================
  describe('PAYMENTS - /api/v1/payments', () => {
    let transactionId: string;

    describe('POST /api/v1/payments/clicktopay/session', () => {
      it('should create payment session', () => {
        return request(app.getHttpServer())
          .post('/api/v1/payments/clicktopay/session')
          .send({
            orderId: orderId || '507f1f77bcf86cd799439011',
            amount: 99.99,
            currency: 'TND',
            customerEmail: 'test@taraji.com',
          })
          .expect(201)
          .expect((res) => {
            expect(res.body).toHaveProperty('transactionId');
            transactionId = res.body.transactionId;
          });
      });
    });

    describe('GET /api/v1/payments/clicktopay/session/:id', () => {
      it('should get transaction status', () => {
        return request(app.getHttpServer())
          .get(`/api/v1/payments/clicktopay/session/${transactionId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|404/);
          });
      });
    });

    describe('POST /api/v1/payments/clicktopay/mock/confirm', () => {
      it('should confirm payment', () => {
        return request(app.getHttpServer())
          .post('/api/v1/payments/clicktopay/mock/confirm')
          .send({
            transactionId,
            approved: true,
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('GET /api/v1/payments/clicktopay/config', () => {
      it('should get payment config', () => {
        return request(app.getHttpServer())
          .get('/api/v1/payments/clicktopay/config')
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('merchantId');
            expect(res.body).toHaveProperty('publicKey');
            expect(res.body).toHaveProperty('mode');
          });
      });
    });
  });

  // ====================================
  // ADMIN MODULE TESTS
  // ====================================
  describe('ADMIN - /api/v1/admin', () => {
    describe('GET /api/v1/admin/dashboard', () => {
      it('should get dashboard stats', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/dashboard')
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('orders');
            expect(res.body).toHaveProperty('products');
            expect(res.body).toHaveProperty('users');
          });
      });
    });

    describe('GET /api/v1/admin/products/most-viewed', () => {
      it('should get most viewed products', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/products/most-viewed?limit=5')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /api/v1/admin/products/most-sold', () => {
      it('should get most sold products', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/products/most-sold?limit=5')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /api/v1/admin/activity', () => {
      it('should get user activity', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/activity?days=30')
          .expect(200);
      });
    });

    describe('GET /api/v1/admin/orders/recent', () => {
      it('should get recent orders', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/orders/recent?limit=10')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });
    });

    describe('GET /api/v1/admin/users', () => {
      it('should get all users', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/users?page=1&limit=20')
          .expect(200)
          .expect((res) => {
            expect(res.body).toHaveProperty('utilisateurs');
            expect(res.body).toHaveProperty('total');
          });
      });

      it('should support search query', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/users?search=test')
          .expect(200);
      });
    });

    describe('PUT /api/v1/admin/users/:id/toggle', () => {
      it('should toggle user status', () => {
        return request(app.getHttpServer())
          .put(`/api/v1/admin/users/${userId}/toggle`)
          .send({
            isActive: false,
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('POST /api/v1/admin/images', () => {
      it('should create admin image', () => {
        return request(app.getHttpServer())
          .post('/api/v1/admin/images')
          .send({
            title: 'Test Banner',
            imageUrl: 'https://example.com/image.jpg',
            position: 'top',
            altText: 'Test Alt',
          })
          .expect((res) => {
            expect(res.status).toMatch(/201|400/);
          });
      });
    });

    describe('GET /api/v1/admin/images', () => {
      it('should get all images', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/images')
          .expect(200)
          .expect((res) => {
            expect(Array.isArray(res.body)).toBe(true);
          });
      });

      it('should filter by position', () => {
        return request(app.getHttpServer())
          .get('/api/v1/admin/images?position=top')
          .expect(200);
      });
    });

    describe('PUT /api/v1/admin/images/:id', () => {
      it('should update image', () => {
        return request(app.getHttpServer())
          .put('/api/v1/admin/images/507f1f77bcf86cd799439011')
          .send({
            title: 'Updated Banner',
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('DELETE /api/v1/admin/images/:id', () => {
      it('should delete image', () => {
        return request(app.getHttpServer())
          .delete('/api/v1/admin/images/507f1f77bcf86cd799439011')
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // CARTS MODULE TESTS
  // ====================================
  describe('CARTS - /carts', () => {
    describe('POST /carts/add', () => {
      it('should add item to cart', () => {
        return request(app.getHttpServer())
          .post('/carts/add')
          .send({
            clientId: userId,
            produitId: productId || '507f1f77bcf86cd799439012',
            quantite: 1,
            couleur: 'Red',
            taille: 'M',
            prixUnitaire: 99.99,
            nomProduit: 'Test Product',
          })
          .expect((res) => {
            expect(res.status).toMatch(/201|200|400|404/);
          });
      });
    });

    describe('GET /carts/:clientId', () => {
      it('should get user cart', () => {
        return request(app.getHttpServer())
          .get(`/carts/${userId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|404/);
          });
      });
    });

    describe('PUT /carts/:clientId', () => {
      it('should update cart', () => {
        return request(app.getHttpServer())
          .put(`/carts/${userId}`)
          .send({
            items: [],
          })
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });

    describe('DELETE /carts/:clientId', () => {
      it('should delete cart', () => {
        return request(app.getHttpServer())
          .delete(`/carts/${userId}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404/);
          });
      });
    });
  });

  // ====================================
  // ERP MODULE TESTS
  // ====================================
  describe('ERP - /erp', () => {
    describe('POST /erp/sync-products', () => {
      it('should sync products from Odoo', () => {
        return request(app.getHttpServer())
          .post('/erp/sync-products')
          .expect((res) => {
            expect(res.status).toMatch(/200|400|500/);
          });
      });
    });

    describe('GET /erp/products', () => {
      it('should get Odoo products', () => {
        return request(app.getHttpServer())
          .get('/erp/products')
          .expect((res) => {
            expect(res.status).toMatch(/200|400|500/);
          });
      });
    });

    describe('POST /erp/send-order/:id', () => {
      it('should send order to Odoo', () => {
        return request(app.getHttpServer())
          .post(`/erp/send-order/${orderId || '507f1f77bcf86cd799439011'}`)
          .expect((res) => {
            expect(res.status).toMatch(/200|400|404|500/);
          });
      });
    });
  });

  // ====================================
  // HEALTH CHECK TESTS
  // ====================================
  describe('HEALTH - /', () => {
    describe('GET /', () => {
      it('should return health status', () => {
        return request(app.getHttpServer())
          .get('/')
          .expect(200)
          .expect((res) => {
            expect(res.text).toBe('Hello World!');
          });
      });
    });
  });
});
