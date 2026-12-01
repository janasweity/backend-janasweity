Library Book API

API لإدارة كتب مكتبة باستخدام Express 5 وTypeScript (ESM + NodeNext + strict)، مع تحقق من المدخلات بـ Zod.

Session 4: بناء الـ API مع تخزين في الذاكرة.
Session 6: استبدال التخزين في الذاكرة بـ PostgreSQL عبر Prisma 7، بدون تغيير روابط الـ API أو شكل الردود أو أكواد الحالة.
Session 7: حماية الـ API: تسجيل مستخدمين ودخول، كلمات مرور مشفّرة بـ bcrypt، توكنات JWT (access + refresh)، وصلاحيات حسب الدور (USER / ADMIN).
المتطلبات
Node.js 20 أو أحدث
PostgreSQL يعمل محليًا، وفيه قاعدة بيانات باسم library_api_db
التشغيل

1. تثبيت الحزم (يشغّل prisma generate تلقائيًا):

bash
cd library-book-api
npm install

2. إعداد متغيرات البيئة: انسخي .env.example إلى .env واستبدلي كل القيم المؤقتة:

bash
cp .env.example .env
المتغير	الوصف
DATABASE_URL	رابط الاتصال بـ PostgreSQL (ضعي كلمة المرور مكان YOUR_PASSWORD)
PORT	منفذ السيرفر (الافتراضي 3000)
JWT_ACCESS_SECRET	سر توقيع الـ access token، 32 حرفًا على الأقل
JWT_REFRESH_SECRET	سر توقيع الـ refresh token، 32 حرفًا على الأقل، ومختلف عن سر الـ access
ADMIN_EMAIL	إيميل أول مدير، يُنشأ عند تشغيل الـ seed
ADMIN_PASSWORD	كلمة مرور المدير (8 أحرف على الأقل)

لتوليد سر عشوائي قوي (شغّليه مرتين، مرة لكل سر):

bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

السيرفر يتحقق من هذه المتغيرات عند التشغيل (src/config/env.ts)، وإذا كان أحدها ناقصًا أو قصيرًا يتوقف فورًا ويطبع رسالة توضّح المشكلة. ملف .env مستثنى من Git في .gitignore، ولا يُرفع إلا .env.example (فيه قيم مؤقتة فقط).

3. تطبيق الـ migrations (تنشئ جداول books وusers وrefresh_tokens):

bash
npm run db:migrate

4. إضافة البيانات الأولية (تنشئ حساب المدير من ADMIN_EMAIL / ADMIN_PASSWORD، وتضيف كتابين إذا كان جدول الكتب فارغًا):

bash
npm run db:seed

تشغيل الـ seed أكثر من مرة آمن: إذا كان المدير موجودًا لا يتغير شيء، وإذا كان الإيميل مسجّلًا كمستخدم عادي تتم ترقيته إلى ADMIN بدون تغيير كلمة مروره.

5. تشغيل السيرفر:

bash
npm run dev

السيرفر يعمل على http://localhost:3000.

الأمر	الوظيفة
npm run dev	تشغيل من src/ مباشرة مع watch
npm run typecheck	فحص الأنواع بدون إخراج ملفات
npm run build	توليد Prisma Client ثم ترجمة TypeScript إلى dist/
npm start	تشغيل النسخة المترجمة من dist/ (بعد build)
npm run db:migrate	تطبيق الـ migrations الموجودة على القاعدة (prisma migrate deploy)
npm run db:migrate:dev	إنشاء migration جديدة بعد تعديل schema.prisma (prisma migrate dev)
npm run db:seed	إنشاء حساب المدير وإضافة الكتابين الأوليين
npm run db:studio	فتح Prisma Studio لعرض البيانات في المتصفح
هيكل المشروع
prisma.config.ts                 # إعدادات Prisma: مكان الـ schema والـ migrations وDATABASE_URL
prisma/
├── schema.prisma                # نماذج Book وUser وRefreshToken و enum Role
├── migrations/
│   ├── 20261126103150_init/     # إنشاء جدول books
│   └── 20261201204219_add_auth/ # إنشاء جداول users وrefresh_tokens و enum Role
└── seed.ts                      # حساب المدير + الكتب الأولية
postman/
└── library-api.postman_collection.json  # كل طلبات auth والكتب
src/
├── server.ts                    # تحميل .env، التحقق منه، ثم تشغيل السيرفر
├── app.ts                       # إعداد Express وربط الـ routes ومعالج الأخطاء
├── config/env.ts                # التحقق من متغيرات البيئة بـ Zod عند التشغيل
├── db/prisma.ts                 # إنشاء Prisma Client مع adapter الخاص بـ PostgreSQL
├── generated/prisma/            # Prisma Client المولَّد (مستثنى من Git)
├── models/
│   ├── book.ts                  # نوع Book، مأخوذ من Prisma
│   └── user.ts                  # PublicUser (بدون passwordHash) و AuthUser
├── types/express.d.ts           # إضافة req.user لأنواع Express
├── schemas/
│   ├── book.schema.ts           # مخططات Zod لـ POST وPATCH
│   └── auth.schema.ts           # مخططات Zod لـ register/login/refresh/logout
├── routes/
│   ├── books.routes.ts          # /api/books مع الصلاحيات لكل مسار
│   └── auth.routes.ts           # /api/auth
├── controllers/
│   ├── books.controller.ts
│   └── auth.controller.ts       # قراءة الطلب، التحقق، وإرسال الرد
├── services/
│   ├── books.service.ts
│   ├── auth.service.ts          # register / login / refresh (rotation) / logout / me
│   ├── token.service.ts         # توقيع والتحقق من JWT وتشفير الـ refresh token (SHA-256)
│   └── password.service.ts      # bcrypt hash/compare
├── errors/http-error.ts         # خطأ مخصص يحمل status code
└── middleware/
    ├── auth.ts                  # authenticate و authorize(...roles)
    └── error-handler.ts         # معالج 404 ومعالج أخطاء مركزي

تدفق الطلب: Route → authenticate → authorize(...) → Controller (يتحقق بـ Zod) → Service (Prisma) → الرد. أي خطأ يُرمى في أي طبقة يصل تلقائيًا إلى errorHandler، لأن Express 5 يمرّر الأخطاء إليه، وكل الأخطاء بنفس الشكل { "error": "..." }.

النماذج
prisma
enum Role {
  USER
  ADMIN
}

model User {
  id            Int            @id @default(autoincrement())
  email         String         @unique
  passwordHash  String
  role          Role           @default(USER)
  createdAt     DateTime       @default(now())
  refreshTokens RefreshToken[]
}

model RefreshToken {
  id        Int       @id @default(autoincrement())
  tokenHash String    @unique
  userId    Int       // FK → User (onDelete: Cascade)
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())
}

نموذج Book لم يتغير: { id, title, author, genre, available }.

المصادقة (Authentication)
كيف تعمل
كلمات المرور تُشفَّر بـ bcrypt (bcryptjs، 12 rounds)، ولا يُرجع passwordHash في أي رد.
Access token: JWT صالح لـ 15 دقيقة، يحتوي userId وrole، ويُرسل في الهيدر Authorization: Bearer <token>.
Refresh token: JWT صالح لـ 7 أيام. يُخزَّن في جدول refresh_tokens مشفّرًا (SHA-256) وليس كنص.
Rotation: كل طلب /refresh يلغي التوكن القديم (revokedAt) ويعطي زوجًا جديدًا.
كشف إعادة الاستخدام: إذا استُخدم refresh token ملغى مرة ثانية (يعني ربما سُرق)، تُلغى كل توكنات هذا المستخدم ويجب أن يسجّل الدخول من جديد.
Logout يلغي الـ refresh token في القاعدة.
كل سر مختلف عن الآخر، لذلك لا يمكن استخدام refresh token مكان access token.
التسجيل العام ينشئ دائمًا مستخدمًا بدور USER، وإرسال role في الـ body يُرفض (400). أول ADMIN يُنشأ فقط عبر الـ seed.
الإيميل يُحوَّل لأحرف صغيرة ويُحذف منه الفراغ قبل الحفظ، لذلك Jana@Mail.com وjana@mail.com نفس الحساب.
Endpoints
Method	Path	Body	نجاح	يحتاج توكن
POST	/api/auth/register	{ email, password }	201 { user }	لا
POST	/api/auth/login	{ email, password }	200 { accessToken, refreshToken, user }	لا
POST	/api/auth/refresh	{ refreshToken }	200 { accessToken, refreshToken }	لا
POST	/api/auth/logout	{ refreshToken }	204 بدون body	لا
GET	/api/auth/me	—	200 { user }	نعم

شكل user في كل الردود:

json
{ "id": 2, "email": "user1@example.com", "role": "USER", "createdAt": "2026-12-01T20:59:44.179Z" }

قواعد التحقق: email بصيغة إيميل صحيحة، password من 8 أحرف على الأقل (و72 بايت كحد أقصى، لأن bcrypt يتجاهل ما بعدها)، وتُرفض أي حقول غير معروفة.

الصلاحيات (Authorization)
Endpoint	Guest (بدون توكن)	USER	ADMIN
GET /api/books	401	✅ 200	✅ 200
GET /api/books/:id	401	✅ 200	✅ 200
POST /api/books	401	403	✅ 201
PATCH /api/books/:id	401	403	✅ 200
DELETE /api/books/:id	401	403	✅ 204
GET /api/auth/me	401	✅ 200	✅ 200

الترتيب: أولًا التحقق من التوكن (401)، ثم الصلاحية (403)، ثم التحقق من الـ body والـ id (400/404). يعني USER يرسل body خاطئ لـ POST /api/books يحصل على 403 وليس 400.

عمليات الكتب
Method	Path	الوصف	نجاح
GET	/api/books	عرض كل الكتب	200
GET	/api/books/:id	عرض كتاب واحد	200
POST	/api/books	إضافة كتاب	201
PATCH	/api/books/:id	تعديل جزئي	200
DELETE	/api/books/:id	حذف كتاب	204
قواعد التحقق
POST: يجب إرسال title وauthor وgenre كنصوص غير فارغة. الحقل available اختياري (قيمته الافتراضية true).
PATCH: كل الحقول اختيارية، لكن يجب إرسال حقل واحد على الأقل.
في الطلبين تُرفض أي حقول غير معروفة، ولا يمكن إرسال id أو تعديله.
الأخطاء
الحالة	Status	مثال الرد
فشل التحقق	400	{"error":"Validation failed","details":[{"field":"title","message":"title cannot be empty"}]}
id غير رقمي	400	{"error":"id must be a positive integer"}
JSON غير صالح	400	{"error":"Invalid JSON body"}
بدون توكن	401	{"error":"Authentication required"}
هيدر بصيغة خاطئة	401	{"error":"Authorization header must be: Bearer <token>"}
توكن غير صالح	401	{"error":"Invalid access token"}
توكن منتهي	401	{"error":"Access token expired"}
إيميل أو كلمة مرور خاطئة	401	{"error":"Invalid email or password"}
refresh token خاطئ/منتهي/ملغى	401	{"error":"Invalid or expired refresh token"}
دور غير مسموح	403	{"error":"You do not have permission to perform this action"}
كتاب غير موجود	404	{"error":"Book with id 9 not found"}
مسار غير موجود	404	{"error":"Route GET /nope not found"}
إيميل مسجّل مسبقًا	409	{"error":"Email is already registered"}
خطأ غير متوقع	500	{"error":"Internal server error"}

رسالة الدخول الخاطئ واحدة سواء كان الإيميل غير موجود أو كلمة المرور خاطئة، حتى لا يعرف أحد أي الإيميلات مسجّلة.

الاختبار في Postman
شغّلي السيرفر (npm run dev).
في Postman: Import ← اختاري الملف postman/library-api.postman_collection.json.
المتغيرات في الـ collection (تبويب Variables):
baseUrl = http://localhost:3000
accessToken وrefreshToken: تُملأ تلقائيًا. طلبات Login وRefresh فيها test script يحفظ التوكنات بعد كل رد ناجح.
bookId: يُحفظ تلقائيًا بعد Create book.
كل طلبات الكتب وMe ترث Bearer Token = {{accessToken}} من إعدادات الـ collection (تبويب Authorization)، لذلك لا حاجة لنسخ التوكن يدويًا.
في طلب Login (ADMIN) ضعي ADMIN_EMAIL وADMIN_PASSWORD من ملف .env.
للتبديل بين المستخدم والمدير: شغّلي طلب Login المناسب، وهو يستبدل التوكنات المحفوظة.

طلبات POST وPATCH تستخدم Body → raw → JSON. الـ id يزيد تلقائيًا ولا يُعاد استخدامه بعد الحذف، لذلك استخدمي الـ id الموجود في رد POST (يحفظه Postman في bookId).

استخدام AI

استخدمت Claude Code لإنشاء المشروع وإعداد TypeScript، وكتابة المسارات ومعالجات الطلبات والخدمات، والتحقق من المدخلات باستخدام Zod، ومعالجة الأخطاء. ساعدني أيضًا في كتابة README، وشغّل فحص الأنواع والبناء واختبر الطلبات بسكربت مؤقت.

شغّلت المشروع بنفسي واختبرت العمليات الخمس في Postman: عرض كل الكتب، عرض كتاب واحد، إضافة كتاب، تعديله، وحذفه. تأكدت أن طلب الإضافة بعنوان فارغ وطلب التعديل بدون حقول يرجعان 400 Bad Request، وأن طلب الكتاب بعد حذفه يرجع 404 Not Found.

Session 6

استخدمت Claude Code لتعريف نموذج Book في Prisma وإنشاء أول migration، واستبدال التخزين في الذاكرة بـ Prisma وPostgreSQL في طبقة الـ services، وتحويل الـ controllers إلى async، وتجهيز .env.example وأوامر الـ migration والـ seed وتحديث هذا الملف. شغّل typecheck وbuild، واختبر العمليات الخمس وحالات الخطأ على قاعدة بيانات تجريبية مؤقتة، ثم حذفها.

الاختبار على library_api_db

شغّلت المشروع على قاعدة library_api_db واختبرت كل العمليات في Postman:

GET /api/books رجّع الكتابين من PostgreSQL (200).
POST /api/books أضاف "The Hobbit" وأخذ id: 4 (201).
GET /api/books/4 رجّع الكتاب (200).
PATCH /api/books/4 مع { "available": false } عدّل الكتاب (200).
بقاء البيانات: أوقفت السيرفر وشغّلته من جديد، وGET /api/books/4 رجّع الكتاب نفسه مع available: false، يعني البيانات محفوظة في PostgreSQL وليست في الذاكرة.
DELETE /api/books/4 حذف الكتاب (204)، وبعدها GET /api/books/4 رجّع 404.
POST بعنوان فارغ رجّع 400 (title cannot be empty).
PATCH /api/books/1 مع {} رجّع 400 (Provide at least one field to update).
POST /api/books/4 رجّع 404 (Route POST /api/books/4 not found).

ما تحققت منه في كود AI: الروابط وشكل الردود وأكواد الحالة بقيت كما في Session 4، وملف .env مستثنى من Git ولا يُرفع إلا .env.example.

Session 7

استخدمت Claude Code لإضافة نموذجي User وRefreshToken و enum Role في Prisma وإنشاء migration جديدة (add_auth) بدون تعديل الـ migration الأولى، وكتابة طبقات المصادقة: auth.routes وauth.controller وauth.service، وخدمات منفصلة لـ bcrypt وJWT، وmiddleware authenticate وauthorize(...roles). ساعدني أيضًا في التحقق من متغيرات البيئة عند التشغيل، وتحديث الـ seed لإنشاء أول مدير، وإنشاء Postman collection يحفظ التوكنات تلقائيًا، وتحديث هذا الملف.

شغّل Claude typecheck وbuild، واختبر بسكربت مؤقت على السيرفر المترجم: التسجيل والدخول، رفض role في body التسجيل، رسالة الدخول الموحدة، التوكنات المنتهية والمزوّرة، rotation وكشف إعادة استخدام الـ refresh token، الـ logout، وصلاحيات USER وADMIN على كل مسارات الكتب. بعد ذلك حذف المستخدم التجريبي من القاعدة.

ما راجعته في كود AI: لا يظهر passwordHash في أي رد، الـ refresh tokens مخزنة مشفّرة في القاعدة، عقد الكتب (الروابط وشكل الردود وأكواد الحالة والتحقق) لم يتغير إلا بإضافة 401/403، و.env غير مرفوع.

نتائج اختباري اليدوي في Postman
GET /api/books بدون توكن رجّع 401 (Authentication required).
POST /api/auth/register أنشأ مستخدم بدور USER (201) بدون إرجاع passwordHash.
POST /api/auth/login رجّع accessToken وrefreshToken وuser (200).
USER: GET /api/books رجّع 200، وPOST /api/books رجّع 403 (You do not have permission to perform this action).
ADMIN: POST /api/books رجّع 201 (id: 6)، وPATCH /api/books/6 رجّع 200، وDELETE /api/books/6 رجّع 204.
POST /api/auth/refresh بـ refresh token صالح رجّع 200 مع توكنات جديدة.
إعادة استخدام نفس الـ refresh token رجّعت 401 (Invalid or expired refresh token)، يعني الـ rotation شغّال.
إرسال access token مكان refresh token رجّع 401.

ملاحظة: دخول المدير admin@library.local رجّع 401 لأن كلمة مروره في القاعدة لم تطابق ADMIN_PASSWORD في .env. للاختبار أنشأت حسابًا عبر register ورقّيته إلى ADMIN بأمر SQL في pgAdmin: UPDATE users SET role = 'ADMIN' WHERE email = 'admin2@test.com';