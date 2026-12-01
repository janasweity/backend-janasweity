# Library Book API

API لإدارة كتب مكتبة باستخدام **Express 5** و**TypeScript** (ESM + NodeNext + strict)، مع تحقق من المدخلات بـ **Zod**.

- **Session 4:** بناء الـ API مع تخزين في الذاكرة.
- **Session 6:** استبدال التخزين في الذاكرة بـ **PostgreSQL** عبر **Prisma 7**، بدون تغيير روابط الـ API أو شكل الردود أو أكواد الحالة.

## المتطلبات
- Node.js 20 أو أحدث
- PostgreSQL يعمل محليًا، وفيه قاعدة بيانات فارغة باسم `library_api_db`

## التشغيل
**1. تثبيت الحزم** (يشغّل `prisma generate` تلقائيًا):
```bash
cd library-book-api
npm install
```

**2. إعداد الاتصال بقاعدة البيانات:** انسخي `.env.example` إلى `.env` وضعي كلمة المرور مكان `YOUR_PASSWORD`:
```bash
cp .env.example .env
```
```
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/library_api_db?schema=public"
```
ملف `.env` مستثنى من Git في `.gitignore`، ولا يُرفع إلا `.env.example`.

**3. تطبيق الـ migration** (ينشئ جدول `books`):
```bash
npm run db:migrate
```

**4. إضافة البيانات الأولية** (اختياري، يضيف كتابين فقط إذا كان الجدول فارغًا):
```bash
npm run db:seed
```

**5. تشغيل السيرفر:**
```bash
npm run dev
```
السيرفر يعمل على `http://localhost:3000` (يمكن تغييره بمتغير `PORT`).

| الأمر | الوظيفة |
|---|---|
| `npm run dev` | تشغيل من `src/` مباشرة مع watch |
| `npm run typecheck` | فحص الأنواع بدون إخراج ملفات |
| `npm run build` | توليد Prisma Client ثم ترجمة TypeScript إلى `dist/` |
| `npm start` | تشغيل النسخة المترجمة من `dist/` (بعد build) |
| `npm run db:migrate` | تطبيق الـ migrations الموجودة على القاعدة (`prisma migrate deploy`) |
| `npm run db:migrate:dev` | إنشاء migration جديدة بعد تعديل `schema.prisma` (`prisma migrate dev`) |
| `npm run db:seed` | إضافة الكتابين الأوليين |
| `npm run db:studio` | فتح Prisma Studio لعرض البيانات في المتصفح |

## هيكل المشروع
```
prisma.config.ts                 # إعدادات Prisma: مكان الـ schema والـ migrations وDATABASE_URL
prisma/
├── schema.prisma                # نموذج Book
├── migrations/
│   └── 20261126103150_init/     # أول migration: إنشاء جدول books
└── seed.ts                      # البيانات الأولية
src/
├── server.ts                    # تشغيل السيرفر على PORT
├── app.ts                       # إعداد Express وربط الـ routes ومعالج الأخطاء
├── db/prisma.ts                 # إنشاء Prisma Client مع adapter الخاص بـ PostgreSQL
├── generated/prisma/            # Prisma Client المولَّد (مستثنى من Git)
├── models/book.ts               # نوع Book، مأخوذ من Prisma
├── schemas/book.schema.ts       # مخططات Zod لـ POST وPATCH
├── routes/books.routes.ts       # تعريف المسارات تحت /api/books
├── controllers/books.controller.ts  # قراءة الطلب، التحقق، وإرسال الرد
├── services/books.service.ts    # منطق العمل والاستعلامات عبر Prisma
├── errors/http-error.ts         # خطأ مخصص يحمل status code
└── middleware/error-handler.ts  # معالج 404 ومعالج أخطاء مركزي
```

**تدفق الطلب:** Route → Controller (يتحقق بـ Zod) → Service (يستعلم من PostgreSQL عبر Prisma) → الرد.
أي خطأ يُرمى في أي طبقة يصل تلقائيًا إلى `errorHandler`، لأن Express 5 يمرّر الأخطاء إليه.

## نموذج Book
```ts
{ id: number; title: string; author: string; genre: string; available: boolean }
```
وهذا تعريفه في Prisma (جدول `books`):
```prisma
model Book {
  id        Int     @id @default(autoincrement())
  title     String
  author    String
  genre     String
  available Boolean @default(true)

  @@map("books")
}
```
بعد `npm run db:seed` تحتوي القاعدة كتابين: `id: 1` (Clean Code) و`id: 2` (Dune).

## العمليات

| Method | Path | الوصف | نجاح |
|---|---|---|---|
| GET | `/api/books` | عرض كل الكتب | 200 |
| GET | `/api/books/:id` | عرض كتاب واحد | 200 |
| POST | `/api/books` | إضافة كتاب | 201 |
| PATCH | `/api/books/:id` | تعديل جزئي | 200 |
| DELETE | `/api/books/:id` | حذف كتاب | 204 |

### قواعد التحقق
- **POST**: يجب إرسال `title` و`author` و`genre` كنصوص غير فارغة. الحقل `available` اختياري (قيمته الافتراضية `true`).
- **PATCH**: كل الحقول اختيارية، لكن يجب إرسال حقل واحد على الأقل.
- في الطلبين تُرفض أي حقول غير معروفة، ولا يمكن إرسال `id` أو تعديله.

### الأخطاء
| الحالة | Status | مثال الرد |
|---|---|---|
| فشل التحقق | 400 | `{"error":"Validation failed","details":[{"field":"title","message":"title cannot be empty"}]}` |
| id غير رقمي | 400 | `{"error":"id must be a positive integer"}` |
| JSON غير صالح | 400 | `{"error":"Invalid JSON body"}` |
| كتاب غير موجود | 404 | `{"error":"Book with id 9 not found"}` |
| مسار غير موجود | 404 | `{"error":"Route GET /nope not found"}` |
| خطأ غير متوقع | 500 | `{"error":"Internal server error"}` |

## أمثلة Postman
في طلبات POST وPATCH: اختر **Body → raw → JSON** (وهذا يضيف `Content-Type: application/json` تلقائيًا).

**1. عرض كل الكتب**
```
GET http://localhost:3000/api/books
```

**2. عرض كتاب بالـ id**
```
GET http://localhost:3000/api/books/1
```

**3. إضافة كتاب**
```
POST http://localhost:3000/api/books
```
```json
{ "title": "The Hobbit", "author": "J.R.R. Tolkien", "genre": "Fantasy" }
```
الرد `201`:
```json
{ "id": 3, "title": "The Hobbit", "author": "J.R.R. Tolkien", "genre": "Fantasy", "available": true }
```

**4. تعديل جزئي**
```
PATCH http://localhost:3000/api/books/3
```
```json
{ "available": false }
```

**5. حذف كتاب**
```
DELETE http://localhost:3000/api/books/3
```
الرد `204` بدون body.

**أمثلة على حالات الرفض**
- `POST /api/books` مع `{ "title": "", "author": 123 }` يعيد `400` مع تفاصيل لكل حقل.
- `PATCH /api/books/1` مع `{}` يعيد `400` (`Provide at least one field to update`).
- `GET /api/books/999` يعيد `404`.
- `GET /api/books/abc` يعيد `400`.

> البيانات محفوظة في PostgreSQL، لذلك تبقى بعد إعادة تشغيل السيرفر.
> الـ id يزيد تلقائيًا ولا يُعاد استخدامه بعد الحذف، لذلك قد يكون id الكتاب الجديد غير `3`. استخدمي الـ id الموجود في رد POST.

## استخدام AI

استخدمت Claude Code لإنشاء المشروع وإعداد TypeScript، وكتابة المسارات ومعالجات الطلبات والخدمات، والتحقق من المدخلات باستخدام Zod، ومعالجة الأخطاء. ساعدني أيضًا في كتابة README، وشغّل فحص الأنواع والبناء واختبر الطلبات بسكربت مؤقت.

شغّلت المشروع بنفسي واختبرت العمليات الخمس في Postman: عرض كل الكتب، عرض كتاب واحد، إضافة كتاب، تعديله، وحذفه. تأكدت أن طلب الإضافة بعنوان فارغ وطلب التعديل بدون حقول يرجعان `400 Bad Request`، وأن طلب الكتاب بعد حذفه يرجع `404 Not Found`.

### Session 6
استخدمت Claude Code لتعريف نموذج Book في Prisma وإنشاء أول migration، واستبدال التخزين في الذاكرة بـ Prisma وPostgreSQL في طبقة الـ services، وتحويل الـ controllers إلى async، وتجهيز `.env.example` وأوامر الـ migration والـ seed وتحديث هذا الملف. شغّل `typecheck` و`build`، واختبر العمليات الخمس وحالات الخطأ على قاعدة بيانات تجريبية مؤقتة، ثم حذفها.

#### الاختبار على library_api_db
شغّلت المشروع على قاعدة `library_api_db` واختبرت كل العمليات في Postman:
- `GET /api/books` رجّع الكتابين من PostgreSQL (`200`).
- `POST /api/books` أضاف "The Hobbit" وأخذ `id: 4` (`201`).
- `GET /api/books/4` رجّع الكتاب (`200`).
- `PATCH /api/books/4` مع `{ "available": false }` عدّل الكتاب (`200`).
- **بقاء البيانات:** أوقفت السيرفر وشغّلته من جديد، و`GET /api/books/4` رجّع الكتاب نفسه مع `available: false`، يعني البيانات محفوظة في PostgreSQL وليست في الذاكرة.
- `DELETE /api/books/4` حذف الكتاب (`204`)، وبعدها `GET /api/books/4` رجّع `404`.
- `POST` بعنوان فارغ رجّع `400` (`title cannot be empty`).
- `PATCH /api/books/1` مع `{}` رجّع `400` (`Provide at least one field to update`).
- `POST /api/books/4` رجّع `404` (`Route POST /api/books/4 not found`).

**ما تحققت منه في كود AI:** الروابط وشكل الردود وأكواد الحالة بقيت كما في Session 4، وملف `.env` مستثنى من Git ولا يُرفع إلا `.env.example`.
