# AWS Centralized API Migration

## نظرة عامة

تم تحويل تطبيق Pixelfed React Native من الاتصال المباشر بخوادم Pixelfed المختلفة إلى نظام مركزي باستخدام AWS. هذا التحويل يوفر:

- **إدارة مركزية**: جميع الاتصالات تتم عبر خدمة AWS واحدة
- **أمان محسن**: طبقة حماية إضافية وإدارة مركزية للمصادقة
- **أداء أفضل**: تحسين الاستجابة وإدارة التخزين المؤقت
- **مراقبة شاملة**: تتبع جميع العمليات والأخطاء مركزياً

## البنية الجديدة

### 1. الخدمات المركزية

#### `src/services/aws-central-api.ts`
- الخدمة الرئيسية للتعامل مع AWS API Gateway
- إدارة المصادقة والرموز المميزة
- معالجة الأخطاء والاستثناءات
- رفع الملفات والوسائط

#### `src/config/aws-config.ts`
- إعدادات AWS والنقاط النهائية
- تكوين الخدمات المختلفة
- إدارة رموز الأخطاء

#### `src/config/environment.ts`
- إدارة متغيرات البيئة
- التحقق من صحة الإعدادات
- دوال مساعدة للبيئة

### 2. طبقات API المحدثة

#### `src/lib/api-central.ts`
- بديل لـ `api.ts` الأصلي
- جميع دوال API تستخدم الخدمة المركزية
- توافق كامل مع الكود الحالي

#### `src/lib/api-context.ts` (محدث)
- يستخدم الخدمة المركزية بدلاً من الاتصال المباشر
- إدارة محسنة للأخطاء والمصادقة

#### `src/requests.ts` (محدث)
- جميع دوال الطلبات تستخدم الخدمة المركزية
- توافق مع الواجهات الحالية

### 3. إدارة المصادقة

#### `src/state/AuthProvider.tsx` (محدث)
- تسجيل الدخول عبر الخدمة المركزية
- إدارة الرموز المميزة المركزية
- تسجيل الخروج المحسن

## الإعداد والتكوين

### 1. متغيرات البيئة

انسخ `.env.example` إلى `.env` وقم بتعديل القيم:

```bash
cp .env.example .env
```

```env
# AWS Configuration
AWS_REGION=us-east-1
AWS_API_GATEWAY_URL=https://your-api-gateway-url.amazonaws.com
AWS_API_KEY=your-api-key-here

# Optional: Cognito Configuration
AWS_COGNITO_USER_POOL_ID=your-user-pool-id
AWS_COGNITO_CLIENT_ID=your-client-id

# Environment
NODE_ENV=development
DEBUG_CENTRAL_API=true
```

### 2. إعداد AWS Infrastructure

#### API Gateway
```yaml
# CloudFormation/SAM Template
Resources:
  PixelfedCentralAPI:
    Type: AWS::ApiGateway::RestApi
    Properties:
      Name: pixelfed-central-api
      Description: Centralized API for Pixelfed mobile app
```

#### Lambda Functions
- `auth-handler`: إدارة المصادقة والرموز المميزة
- `posts-handler`: إدارة المنشورات والمحتوى
- `users-handler`: إدارة المستخدمين والملفات الشخصية
- `media-handler`: رفع ومعالجة الوسائط

#### DynamoDB Tables
- `pixelfed-users`: معلومات المستخدمين
- `pixelfed-posts`: المنشورات والمحتوى
- `pixelfed-servers`: قائمة الخوادم المدعومة
- `pixelfed-sessions`: جلسات المستخدمين

### 3. الأمان

#### API Keys
- استخدم AWS API Keys لحماية النقاط النهائية
- قم بتدوير المفاتيح بانتظام

#### IAM Roles
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Query",
        "dynamodb:Scan"
      ],
      "Resource": "arn:aws:dynamodb:*:*:table/pixelfed-*"
    }
  ]
}
```

## التغييرات الرئيسية

### 1. إدارة البيانات

**قبل:**
```typescript
const instance = Storage.getString('app.instance')
const token = Storage.getString('app.token')
const url = `https://${instance}/api/v1/statuses`
```

**بعد:**
```typescript
const response = await centralApiService.get('/posts/timeline')
```

### 2. المصادقة

**قبل:**
```typescript
const response = await fetch(`https://${server}/oauth/token`, {
  method: 'POST',
  body: formData
})
```

**بعد:**
```typescript
const response = await centralApiService.login({
  username,
  password,
  server
})
```

### 3. رفع الملفات

**قبل:**
```typescript
const formData = new FormData()
formData.append('file', file)
const response = await fetch(`https://${instance}/api/v2/media`, {
  method: 'POST',
  body: formData
})
```

**بعد:**
```typescript
const response = await centralApiService.uploadFile(file, metadata)
```

## المزايا

### 1. الأمان
- طبقة حماية إضافية بين التطبيق والخوادم
- إدارة مركزية للمصادقة
- تشفير البيانات الحساسة

### 2. الأداء
- تخزين مؤقت ذكي للبيانات
- ضغط الاستجابات
- توزيع الأحمال

### 3. المراقبة
- تتبع جميع الطلبات والاستجابات
- إحصائيات الاستخدام
- تنبيهات الأخطاء

### 4. القابلية للتوسع
- إضافة خوادم جديدة بسهولة
- دعم المزيد من المستخدمين
- تحديثات سلسة

## الاختبار

### 1. اختبار الوحدة
```bash
npm test -- --testPathPattern=central-api
```

### 2. اختبار التكامل
```bash
npm run test:integration
```

### 3. اختبار الأداء
```bash
npm run test:performance
```

## النشر

### 1. البيئة التطويرية
```bash
npm run deploy:dev
```

### 2. البيئة الإنتاجية
```bash
npm run deploy:prod
```

## استكشاف الأخطاء

### 1. مشاكل الاتصال
- تحقق من متغيرات البيئة
- تأكد من صحة URL الخدمة المركزية
- راجع سجلات CloudWatch

### 2. مشاكل المصادقة
- تحقق من صحة API Key
- راجع إعدادات Cognito
- تأكد من صحة الرموز المميزة

### 3. مشاكل الأداء
- راجع إعدادات Lambda
- تحقق من حدود DynamoDB
- راقب استخدام الذاكرة

## الدعم

للحصول على المساعدة:
1. راجع السجلات في CloudWatch
2. تحقق من حالة الخدمات في AWS Console
3. استخدم وضع التطوير للتشخيص المفصل

## الترقية من النظام القديم

### 1. النسخ الاحتياطي
```bash
# نسخ احتياطي من البيانات المحلية
npm run backup:local-data
```

### 2. الترحيل
```bash
# ترحيل البيانات إلى النظام المركزي
npm run migrate:to-central
```

### 3. التحقق
```bash
# التحقق من نجاح الترحيل
npm run verify:migration
```

---

تم تطوير هذا النظام لتحسين تجربة المستخدم وتوفير منصة أكثر أماناً وموثوقية لتطبيق Pixelfed.