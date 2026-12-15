# دليل مراجعة ومناقشة مشروع Database Systems — Team #12
**مشروع:** Esports Tournament Management System  
**الكلية:** EELU — Computers & Information Technology (Level 2)  
**المرجع البرمجي:** ملف `Project_Final_v3.sql` وقاعدة البيانات `EsportsTournamentDB_Reviewed` على **Microsoft SQL Server (SSMS)**  

---

## 1. مقدمة سريعة للتيم (Overview & How to Review)

أهلاً يا شباب! الدليل ده اتعمل عشان نراجع سوا محتوى الـ **17 سلايد** الموجودة في مسار `/presentation` قبل المناقشة، ونتأكد إن كل تفصيلة مطابقة تماماً لشغلنا في الـ **ERD** والـ **Relational Schema** وكود الـ **SQL Server** (`Project_Final_v3.sql`).

العرض متقسم على الـ **4 مراحل الأساسية للمادة**:
1. **Phase 1 — System Description (Slides 01–04):** تعريف المشروع، الـ Mini-World، الأهداف، ونطاق النظام (`In Scope` vs `Out of Scope`).
2. **Phase 2 — Conceptual Design / Chen ERD (Slides 05–06):** شرح قواعد التصميم المفاهيمي والرسمة التفاعلية للـ `ERD` (`7 Strong Entities` + `1 Weak Entity` + `9 Relationships`).
3. **Phase 3 — Relational Mapping (Slides 07–08):** قواعد التحويل من الـ `ERD` إلى الجداول والـ `Relational Schema` الكاملة (`12 Tables` + `13 Foreign Keys`).
4. **Phase 4 — SQL Server Implementation (Slides 09–15):** التنفيذ الفعلي على **SSMS** من خلال `DDL`، `DML`، و`DQL` مع إمكانية تشغيل الـ Queries لايف جوه السلايد، يليها عرض أسماء التيم (`Slide 16`) وخاتمة اللايف ديمو (`Slide 17`).

**المطلوب من كل عضو في Team #12:**
اقرأ السلايدز كلها—وبالذات الجزء الخاص بيك في التقسيمة تحت—ولو لقيت أي تعديل في صياغة، أو أسهم، أو تعليق Query محتاج يتظبط، بلغنا بيه قبل المناقشة.

---

## 2. شرح تفصيلي لكل سلايد (`Slide 01` إلى `Slide 17`)

### Slide 01 — Cover (`Esports Tournament Management System`)
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - العنوان الرئيسي: `Esports Tournament Management System`.
  - العنوان الفرعي: `Database Systems — Practical Lab Project | Conceptual Design (ERD), Relational Mapping & Microsoft SQL Server Implementation`.
  - بيانات الكلية والمشروع: `EELU — Computers & Information Technology [ PRACTICAL LAB ]`، و4 بادجات: `Microsoft SQL Server (SSMS)`، `12 Tables`، `8 Entities`، `10+ SQL Queries`، مع الإشارة للسكربت `Project_Final_v3.sql` وقاعدة البيانات `EsportsTournamentDB_Reviewed`.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنفتح بيها المناقشة ونقدم فكرة المشروع في 15 ثانية: ده نظام إدارة بطولات ألعاب إلكترونية مبني بالكامل من الصفر على **Microsoft SQL Server**، بداية من تحليل النظام ورسم الـ `ERD`، مروراً بالـ `Relational Mapping` لـ 12 جدول، وصولاً لتنفيذ الـ `DDL / DML / DQL`.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** هل استخدمتوا داتاسيت جاهزة من بره (زي Kaggle) ولا بنيتوا الداتا بنفسكم؟  
  - **ج:** لأ يا دكتور، إحنا صممنا الـ Schema من الصفر وكتبنا بيانات اختبار واقعية بنفسنا باستخدام جمل `INSERT INTO` (5 لـ 18 صف في الجداول الأساسية، وإجمالي 273 صف على مستوى الـ 12 جدول).
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن اسم الكلية (`EELU — Computers & Information Technology`) واسم قاعدة البيانات (`EsportsTournamentDB_Reviewed`) واضحين ومفيش أي شعار أو اسم تجاري خارجي.

---

### Slide 02 — Introduction — The Mini-World
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - وصف الـ Mini-World: إدارة الألعاب، البطولات، الفرق، اللاعبين، الحكام، المباريات، الرعاة (`Sponsors`)، والجوائز (`Prizes`).
  - شريط مراحل الهندسة الـ 4 (`4-Phase Workflow`): `Phase 01: System Analysis` ← `Phase 02: Conceptual ERD` ← `Phase 03: Relational Mapping` ← `Phase 04: SQL Server (DDL, DML, DQL)`.
  - 3 كروت تلخص: `01 // Competition Lifecycle`، `02 // People & Roles`، و`03 // Custom Academic Data`.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنوضح للدكتور أو المعيد "العالم المصغر" (`Mini-World`) اللي بنمثله، وإن كل كيان في البطولات الحقيقية له دور محدد وعلاقة واضحة بباقي الكيانات، وإننا مشينا بمنهجية هندسية منظمة من التحليل للـ `SQL`.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ليه اعتمدتوا نظام `Bo1 / Bo3 / Bo5` في المباريات؟  
  - **ج:** لأن في البطولات الحقيقية أدوار المجموعات غالباً بتتلعب Best of 3 والنهائيات Best of 5، فخزّنا العمود `Format` كرقم (`1` أو `3` أو `5`) مع `CHECK Constraint` عشان نضمن صحة القيم.
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن الـ 4 مراحل في الـ Workflow مكتوبين بنفس ترتيب تسليم المشروع في الكورس.

---

### Slide 03 — System Objectives
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 5 كروت للأهداف الأساسية:
    1. `01 // Centralize game catalogs & tournament schedules` (تجميع الألعاب وجداول البطولات والرسوم).
    2. `02 // Organize teams, player rosters & salaries` (تنظيم الفرق واللاعبين والرواتب).
    3. `03 // Track registrations, sponsorships & prize pools` (متابعة التسجيلات والتمويل والجوائز).
    4. `04 // Record multi-format match results & player stats` (توثيق نتائج المباريات وإحصائيات كل لاعب).
    5. `05 // Enforce integrity & eliminate redundancy` (ضمان سلامة البيانات ومنع التكرار باستخدام المفاتيح والقيود).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنربط كل مشكلة عملية في تنظيم البطولات بهدف تقني في الداتابيز (مثلاً: منع تكرار إيميلات اللاعبين، ربط كل لاعب بفريق واحد، وحساب الجوائز والتمويل بدقة).
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** إزاي النظام منع تكرار البيانات (`Redundancy`)؟  
  - **ج:** عن طريق فصل الكيانات المستقلة في جداول لوحدها (زي `GAME` و`TEAM` و`SPONSOR`)، واستخدام `Foreign Keys` بدل تكرار النصوص، مع تطبيق `Composite Primary Keys` في جداول الربط عشان نفس الفريق ميسجلش في نفس البطولة مرتين.
- **مطلوب مراجعته من التيم (Review Check):**
  - مراجعة صياغة الـ 5 أهداف والتأكد إنهم بيغطوا كل الجداول الموجودة في السكربت.

---

### Slide 04 — System Scope
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - عمودين للمقارنة:
    - **In Scope:** جدولة البطولات، موافقات تسجيل الفرق (`Approved / Pending / Rejected`)، تعيين الحكام، نتائج المباريات (`Bo1/Bo3/Bo5`)، إحصائيات اللاعبين، وحسابات الرعاة والجوائز.
    - **Out of Scope:** البث المباشر للفيديو (`Live streaming`)، ربط APIs داخل اللعبة لحظياً، بوابات الدفع الإلكتروني (`Payment gateways`)، ومبيعات تذاكر الجمهور.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - مهم جداً في المناقشة نبين إننا فاهمين حدود النظام (`Boundaries`)؛ إحنا بنبني نظام إدارة قواعد بيانات للبطولة مش منصة بث ولا بوابة دفع بنكية.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** لو مفيش Payment Gateway، إزاي بتحسبوا الفلوس في النظام؟  
  - **ج:** بنسجل مبالغ الرعاية (`SPONSORSHIP.Amount`) ورسوم التسجيل (`TOURNAMENT.Registration_Fee`) وقيم الجوائز (`PRIZE.Amount`) كقيم مالية (`DECIMAL(10,2)`) وبنعمل عليها تقارير مالية بالـ `SQL` (زي حساب الفائض المالي لكل بطولة في Query 24).
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن مفيش أي ميزة مكتوبة في `In Scope` مش مدعومة فعلاً في الجداول.

---

### Slide 05 — Conceptual Design Rules (ERD Concepts)
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 6 كروت تشرح رموز **Chen Notation** المستخدمة في مشروعنا:
    1. `7 Strong Entities`: `Game`, `Tournament`, `Sponsor`, `Matches`, `Referee`, `Team`, `Player`.
    2. `1 Weak Entity (Prize)`: مستطيل مزدوج، والـ Partial Key هو `Placement` (تحته خط متقطع)، مع علاقة التعريف `awards` (معين مزدوج).
    3. `Composite Attribute`: `Player.Name` يتفرع إلى `First_Name` و`Last_Name`.
    4. `Derived Attributes`: `Player.Age` (من `Birth_Date`) و`Tournament.Duration_Days` (من `Start_Date` و`End_Date`) — شكل بيضاوي متقطع ومش بيتخزنوا في الجداول.
    5. `Cardinality (1:N & M:N)`: 5 علاقات `1:N` و4 علاقات `M:N` عليها Attributes خاصة بيها (`Sponsorship`, `Registration`, `Match_Team`, `Player_Stats`).
    6. `Total vs. Partial Participation`: الخط المزدوج للإلزام (`Total`) والخط المفرد للاختياري (`Partial`).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - السلايد دي بتجهز الدكتور قبل ما يشوف رسمة الـ `ERD` الكبيرة في السلايد الجاية، وبتثبت إننا فاهمين كل رمز في **Chen Notation** مش مجرد راسمين مربعات وخلاص.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ليه `Age` و`Duration_Days` عملتوهم `Derived Attributes` ومخزنتوهمش كأعمدة في الجداول؟  
  - **ج:** لأن العمر بيتغير كل سنة ومدة البطولة ناتج طرح تاريخين؛ لو اتخزنوا هيبقوا عرضة لعدم التحديث (`Inconsistency`)، فالأصح حسابهم وقت الاستعلام باستخدام `DATEDIFF` زي ما عملنا في Query 2 وQuery 7.
- **مطلوب مراجعته من التيم (Review Check):**
  - مراجعة ذكر الـ Derived Attributes الاثنين (`Age` و`Duration_Days`) والتأكد من تطابقهم مع الرسمة في Slide 06.

---

### Slide 06 — Interactive Chen ERD
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - رسمة الـ `ERD` التفاعلية الكاملة بـ **Chen Notation**:
    - **7 Strong Entities:** `Game` (`Game_ID`, `Title`, `Genre`, `Publisher`)، `Tournament` (`Tournament_ID`, `Name`, `Start_Date`, `End_Date`, `Status`, `Duration_Days` [dashed], `Location`, `Registration_Fee`)، `Sponsor` (`Sponsor_ID`, `Name`, `Industry`, `Sponsor_Type`)، `Matches` (`Match_ID`, `Match_Date`, `Stage`, `Format`)، `Referee` (`Referee_ID`, `Full_Name`, `License_Level`, `Country`)، `Team` (`Team_ID`, `Name`, `Country`, `Founded_Date`)، `Player` (`Player_ID`, `Birth_Date`, `Age` [dashed], `Salary`, `Nickname`, `Email`, `Name` ← `First_Name`, `Last_Name`).
    - **1 Weak Entity:** `Prize` (`Placement` [partial key], `Amount`).
    - **9 Relationships:** `is played in` (`1:N`, Total على `Tournament`)، `Sponsorship` (`M:N`, `Amount`)، `awards` (Double diamond `1:N`, Total على `Prize`)، `contains` (`1:N`, Total على `Matches`)، `officiates` (`N:1`, Total على `Matches`)، `Registration` (`M:N`, `Registration_Date`, `Status`)، `Match_Team` (`N:M`, Total على `Matches`, `Score`, `Is_Winner`)، `Player_Stats` (`M:N`, `Points_Scored`, `Rating`, `Assists`)، و`has` (`1:N`, Total على `Player`).
  - أزرار Quick-Focus (`Full ERD`, `Tournaments & Sponsors`, `Matches & Officiating`, `Teams & Players`)، زوم `50%–250%`، سحب بالماوس، وInspector جانبي قابل للطي.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنستعرض الرسمة الأول في وضع `Full ERD`، وبعدها نضغط على كيان زي `Tournament` أو `Player` أو `Prize` عشان يظهر في الـ Inspector كل الـ Attributes والـ Rules، أو نستخدم أزرار التركيز (`Quick-Focus`) عشان نقرّب على جزء معين لو الدكتور سأل عنه.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ليه `Prize` اعتبرتوها `Weak Entity` مش `Strong Entity`؟  
  - **ج:** لأن الجائزة ملهاش وجود مستقل بره البطولة؛ المركز الأول (`Placement = 1`) بيتكرر في كل بطولة، فـ `Placement` لوحده مش كافي يميز الصف (`Partial Key`) ولازم يتجمع مع `Tournament_ID` من العلاقة التعريفية `awards`.
- **مطلوب مراجعته من التيم (Review Check):**
  - فحص الـ 9 علاقات واتجاه الـ Cardinalities (`1:N` / `M:N`) والخطوط المزدوجة (`Total Participation`) والتأكد إن مفيش أي أسماء متداخلة عند الزوم `100%`.

---

### Slide 07 — Relational Mapping Rules
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 5 خطوات واضحة للتحويل من الـ `ERD` إلى الجداول:
    1. `Strong Entities → Base Tables` (تحويل الـ 7 كيانات القوية إلى 7 جداول).
    2. `1:N Relationships → Foreign Keys` (نقل مفتاح الـ `1` كـ `FK` في جدول الـ `N`: مثل `Game_ID` في `TOURNAMENT`، و`Team_ID` في `PLAYER`، و`Tournament_ID` و`Referee_ID` في `MATCHES`).
    3. `Weak Entity (Prize) → Composite PK` (مفتاح مركب `(Tournament_ID, Placement)` مع `ON DELETE CASCADE`).
    4. `4 M:N Relationships → Junction Tables` (`REGISTRATION`, `SPONSORSHIP`, `MATCH_TEAM`, `PLAYER_STATS` بمفاتيح مركبة وأعمدة العلاقة).
    5. `Composite & Derived Attributes` (فك `Name` إلى `First_Name` و`Last_Name`، وعدم تخزين `Age` و`Duration_Days`).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنشرح ليه عدد العناصر زاد من **8 Entities** في الـ `ERD` إلى **12 Tables** في الـ `Relational Schema` (8 جداول من الكيانات + 4 جداول ربط للـ `M:N`).
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ليه الـ `Composite Attribute` (`Player.Name`) بقى عمودين في SQL؟  
  - **ج:** لأن النموذج العلائقي (`Relational Model`) يشترط إن كل خلية تكون قيمة ذرية (`Atomic Value` / `1NF`)، فبنفك `Name` لـ `First_Name` و`Last_Name` عشان نقدر نبحث أو نرتب بالاسم الأول أو الأخير بسهولة.
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد من حفظ المعادلة: `7 Strong + 1 Weak + 4 M:N Junction = 12 Tables`.

---

### Slide 08 — Interactive Relational Schema (12 Tables)
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - رسمة تفاعلية للـ **12 جدول** بالضبط كما في `Project_Final_v3.sql`:
    - `GAME`, `TEAM`, `PLAYER`, `TOURNAMENT`, `REFEREE`, `MATCHES`, `PRIZE`, `SPONSOR`, `REGISTRATION`, `MATCH_TEAM`, `PLAYER_STATS`, `SPONSORSHIP`.
  - كل جدول يعرض أنواع البيانات (`INT`, `NVARCHAR`, `DECIMAL(10,2)`, `DATE`, `BIT`)، علامات `PK` و`FK` و`P/F`، خط تحت الـ `Primary Key` (بما فيها المفاتيح المركبة)، وإشارة `(FK)`، مع أسهم ملونة تربط كل `FK` بالـ `PK` المقابل له.
  - أزرار فلترة (`All 12 Tables`, `Core Entities`, `Junction Tables`)، وتظليل تلقائي للأسهم عند الوقوف أو الضغط على أي جدول.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - لما نضغط على جدول زي `MATCHES` أو `PLAYER_STATS`، الأسهم بتنور وتوضح الجداول المرتبطة بيه والـ `Foreign Keys` الخارجة والداخلة، والـ Inspector بيعرض تفاصيل الـ `CHECK` و`UNIQUE` و`ON DELETE`.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** أي `Foreign Key` في السكيما عليه `ON DELETE CASCADE` وليه؟  
  - **ج:** جدول `PRIZE` فقط (`prize_tournament_fk`) لأن `PRIZE` كيان ضعيف تابع للبطولة؛ فلو البطولة اتمسحت لازم جوائزها تتمسح تلقائياً، أما باقي الـ 12 `FK` فبيستخدموا سلوك SQL Server الافتراضي (`NO ACTION`) حمايةً للسجلات التاريخية من المسح بالخطأ.
- **مطلوب مراجعته من التيم (Review Check):**
  - الوقوف بالماوس على الـ 4 Junction Tables (`REGISTRATION`, `MATCH_TEAM`, `PLAYER_STATS`, `SPONSORSHIP`) والتأكد إن الخطوط بتوصل للـ `PK` الصحيح في كل جدول أب.

---

### Slide 09 — SQL Server Implementation Overview
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - جسر التنفيذ (`01 // DDL` ← `02 // DML` ← `03 // DQL`).
  - 3 كروت: `Strict Execution Order` (جداول الـ `PK` قبل جداول الـ `FK`)، `Microsoft SQL Server` (تنفيذ مباشر في `SSMS` على `EsportsTournamentDB_Reviewed`)، و`Custom Test Records` (بيانات من تأليف التيم عبر `INSERT INTO`).
  - بلوك الحالة الحي (`Active Database`): يعرض عدد الصفوف الفعلي في كل جدول من الـ 12 جدول (بإجمالي 273 صف في حالة الـ Seed الأساسية).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بننتقل هنا من التصميم النظري للتنفيذ العملي في **SQL Server Management Studio (SSMS)**، وبنأكد إن ترتيب تشغيل الأوامر أساسي عشان مفيش `Foreign Key Constraint` يضرب وقت الإنشاء أو الإدخال.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** إيه اللي هيحصل لو حاولنا نعمل `CREATE TABLE PLAYER` أو `INSERT INTO PLAYER` قبل `TEAM`؟  
  - **ج:** السيرفر هيرفض الأمر ويطلع Error لأن جدول `PLAYER` فيه `FOREIGN KEY (Team_ID)` بيشاور على جدول `TEAM` اللي لازم يكون موجود ومليان بالبيانات قبله.
- **مطلوب مراجعته من التيم (Review Check):**
  - مراجعة إن أرقام الصفوف المعروضة في البلوك السفلي مطابقة لعدد سجلات `Project_Final_v3.sql` (مثل `PLAYER = 18`, `MATCHES = 19`, `PLAYER_STATS = 114`).

---

### Slide 10 — DDL — Data Definition Language
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 4 كروت لأوامر الـ DDL: `CREATE DATABASE` (`EsportsTournamentDB_Reviewed`)، `CREATE TABLE`، `Data Types` (`INT`, `VARCHAR`, `NVARCHAR`, `DATE`, `DECIMAL(10,2)`, `BIT`)، و`ALTER TABLE` (تعديل نوع `TEAM.Name` و`TEAM.Country` إلى `NVARCHAR` وإضافة `UNIQUE (Name)`).
  - مصفوفة الـ 6 قيود (`Constraint Matrix`): `PRIMARY KEY`, `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, `CHECK`, و`DEFAULT`.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنوضح إن `DDL` مش بس لإنشاء الجداول، لكنها خط الدفاع الأول عن جودة البيانات (`Data Integrity`) عن طريق قيود مثل `CHECK (Salary > 0)` و`CHECK (Rating BETWEEN 0 AND 10)` و`DEFAULT GETDATE()`.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** إيه الفرق بين `VARCHAR` و`NVARCHAR` وليه عملتوا `ALTER TABLE` على جدول `TEAM`؟  
  - **ج:** `NVARCHAR` يدعم النصوص متعددة اللغات (Unicode زي العربي)، وجدول `TEAM` اتعمل في البداية بـ `VARCHAR` فاستخدمنا `ALTER TABLE ... ALTER COLUMN` لتوحيده لـ `NVARCHAR` وأضفنا قيد `UNIQUE` على اسم الفريق `team_name_uq`.
- **مطلوب مراجعته من التيم (Review Check):**
  - مراجعة كل أمثلة الـ `CHECK` والـ `DEFAULT` والتأكد إنها مطابقة للكود في الجزء الأول والثاني من `Project_Final_v3.sql`.

---

### Slide 11 — DDL Code Showcase
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - عرض كود T-SQL حقيقي من `Project_Final_v3.sql` متقسم لـ 3 تابات تفاعلية:
    1. `01 // Core Tables`: كود `CREATE TABLE PLAYER` و`CREATE TABLE TOURNAMENT`.
    2. `02 // Junction Tables`: كود `CREATE TABLE REGISTRATION` و`CREATE TABLE PLAYER_STATS`.
    3. `03 // Constraints & ALTER TABLE`: كود `CREATE TABLE PRIZE` (مع `ON DELETE CASCADE`) + أوامر `ALTER TABLE TEAM` من Part 2.
  - مع ملاحظات توضيحية على اليمين لكل تاب.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنقلب بين الـ 3 تابات قدام الدكتور عشان نوريه شكل الكود الفعلي اللي اتكتب واتنفذ في **SSMS**، مع التركيز على أسماء القيود (`CONSTRAINT player_team_fk`, `tournament_dates_ck`) والمفاتيح المركبة.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** في جدول `TOURNAMENT` إزاي ضمنتوا إن تاريخ النهاية ميسبقش تاريخ البداية؟  
  - **ج:** أضفنا قيد `CONSTRAINT tournament_dates_ck CHECK (End_Date >= Start_Date)` جوه تعريف الجدول.
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن الـ 3 تابات بتفتح بسرعة وإن أسطر الكود متنسقة وواضحة بدون قص.

---

### Slide 12 — DML — Data Manipulation Language
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 3 كروت:
    1. `INSERT INTO (PK → FK)`: إدخال بيانات اختبار واقعية (5–18 صف في الجداول الأساسية) بترتيب الاعتمادية.
    2. `UPDATE ... WHERE`: تعديل راتب لاعب محدد (`WHERE Player_ID = 1`) مع التحقق من قيد الراتب.
    3. `DELETE ... WHERE`: حذف سجل تسجيل محدد بمفتاح مركب (`WHERE Team_ID = 3 AND Tournament_ID = 3`).
  - بانر ملخص للأرقام المدخلة: `5 GAMES · 6 TEAMS · 5 REFEREES · 5 SPONSORS · 18 PLAYERS · 6 TOURNAMENTS · 19 MATCHES`.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنوضح إننا طبقنا الـ 3 عمليات الأساسية في `DML` (`INSERT`, `UPDATE`, `DELETE`)، وإننا دايماً بنستخدم `WHERE` في التعديل والحذف عشان ميتأثرش غير الصف المستهدف فقط.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ليه مخدناش `Player_ID` وإحنا بنعمل `INSERT INTO PLAYER`؟  
  - **ج:** لأن عمود `Player_ID` متعرف كـ `IDENTITY(1,1)` في SQL Server، فالسيرفر بيولد الرقم التسلسلي تلقائياً لكل صف جديد.
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن أرقام البانر السفلي مطابقة تماماً للـ `INSERT` statements في `Project_Final_v3.sql`.

---

### Slide 13 — DML Code Showcase
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - عرض كود T-SQL حقيقي من `Project_Final_v3.sql` متقسم لـ 4 تابات:
    1. `01 // Parent records / GAME` (إدخال الـ 5 ألعاب).
    2. `02 // Dependent records / PLAYER` (إدخال الـ 18 لاعب المرتبطين بـ `Team_ID`).
    3. `03 // Targeted salary update` (`UPDATE PLAYER SET Salary = 5500 WHERE Player_ID = 1;`).
    4. `04 // Withdraw a registration` (`DELETE FROM REGISTRATION WHERE Team_ID = 3 AND Tournament_ID = 3;`).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنوضح في تاب 2 إن `Team_ID` قيمته من 1 لـ 6 بناءً على ترتيب إدخال الفرق قبلها، وفي تاب 3 و4 بنوري إن شروط `WHERE` مبنية على الـ `Primary Key` (مفرد في `PLAYER` ومركب في `REGISTRATION`).
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** لو نسيت شرط الـ `WHERE` في جملة `DELETE FROM REGISTRATION` إيه اللي هيحصل؟  
  - **ج:** هيتم مسح كل صفوف جدول التسجيلات بالكامل، وده خطر كبير؛ عشان كده في جداول الـ `M:N` لازم نحدد شقّي المفتاح المركب (`Team_ID` و`Tournament_ID`) في الـ `WHERE`.
- **مطلوب مراجعته من التيم (Review Check):**
  - مراجعة التابات الأربعة والتأكد من وضوح الملاحظات الجانبية لكل جملة.

---

### Slide 14 — DQL — Data Query Language Coverage
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - 5 كروت تغطي كل متطلبات الاستعلامات المطلوبة للتقييم:
    1. `01 // Filtering`: `WHERE`, `AND / OR`, `BETWEEN`, `IN`, `LIKE`.
    2. `02 // Sorting & Uniqueness`: `ORDER BY`, `DISTINCT`, `TOP`.
    3. `03 // Aggregations`: `COUNT`, `SUM`, `AVG`, `MAX`, `MIN` مع `GROUP BY` و`HAVING`.
    4. `04 // Multi-Table JOINs`: `INNER JOIN` (لحد 5 جداول في Query 16) و`LEFT JOIN`.
    5. `05 // Subqueries`: Scalar `MAX` subquery، Correlated subquery، `IN` subquery، وNested subquery داخل `HAVING`.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - السلايد دي بتلخص للدكتور إن السكربت فيه تغطية شاملة لكل موضوعات الـ `SQL Queries` في المنهج (مش مجرد `SELECT *`).
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** إيه الفرق بين `WHERE` و`HAVING` وإمتى استخدمتوا كل واحدة؟  
  - **ج:** `WHERE` بتفلتر الصفوف الفردية قبل التجميع (زي فلترة `Status = 'Approved'` في Query 15)، أما `HAVING` بتفلتر المجموعات الناتجة بعد الـ `GROUP BY` (زي `HAVING SUM(pl.Salary) > 10000` في Query 13).
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن كل عضو فاهم الفرق بين `INNER JOIN` و`LEFT JOIN` ومثال عليهم من استعلاماتنا.

---

### Slide 15 — DQL Interactive Queries Showcase
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - مستعرض تفاعلي للاستعلامات الحقيقية من `Project_Final_v3.sql` متقسم لـ 4 تابات رئيسية (4 Queries في كل تاب = 16 Query جاهزة للتشغيل لايف بالـ `-- Query X:` comment بتاعها):
    - **Filtering & Sorting:** `Query 4` (`DISTINCT`), `Query 5` (`WHERE / AND / OR / BETWEEN`), `Query 6` (`LIKE / IN`), `Query 7` (`TOP 5 / DATEDIFF` لحساب `Age`).
    - **Aggregations & GROUP BY:** `Query 3` (`COUNT / MIN / MAX`), `Query 8` (`CASE` لتقسيم الرواتب), `Query 13` (`SUM / AVG / HAVING`), `Query 17` (`MAX - MIN = 1` للمباريات المتقاربة).
    - **Multi-Table JOINs:** `Query 2` (`INNER JOIN` + حساب `Duration_Days`), `Query 14` (`Standings` وتحويل `BIT` إلى `INT`), `Query 16` (`5-table INNER JOIN` للأبطال والجوائز), `Query 20` (`LEFT JOIN` لحمل عمل الحكام).
    - **Subqueries:** `Query 10` (`MAX` scalar subquery), `Query 11` (`Correlated subquery` لأعلى راتب بكل فريق), `Query 18` (`IN` subquery للاعبي الأبطال), `Query 25` (`Nested subquery` داخل `HAVING` للجوائز فوق المتوسط).
  - زر **`RUN QUERY →`** لتنفيذ الـ Query وعرض الجدول الناتج مباشرة جوه السلايد.
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - دي أقوى سلايد عملية في العرض؛ أي عضو يقدر يختار الفئة والـ Query ويشرح الكومنت بتاعها وبعدين يدوس `RUN QUERY` عشان يطلع الناتج لايف قدام الدكتور في أجزاء من الثانية.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** في `Query 14` ليه عملتوا `CAST(mt.Is_Winner AS INT)` قبل `SUM`؟  
  - **ج:** لأن نوع العمود `Is_Winner` هو `BIT` (0 أو 1)، وSQL Server لا يسمح بعمل `SUM()` مباشرة على عمود نوعه `BIT`، فلازم نحوله لـ `INT` الأول عشان نعد مرات الفوز.
- **مطلوب مراجعته من التيم (Review Check):**
  - تجربة الضغط على `RUN QUERY` لـ Query واحدة على الأقل من كل تاب قبل المناقشة للتأكد من سلامة المخرجات.

---

### Slide 16 — Team Members
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - بانر: `EELU — Computers & Information Technology` | `LEVEL 2 / DS211 / TEAM #12`.
  - 5 كروت لأعضاء الفريق بالأسماء الكاملة، الحروف الأولى (`Monogram`)، والأرقام الجامعية الرسمية:
    1. `Abdallah Mohamed Farouk` (`AM`) — `ID // 2501739`
    2. `Mostafa Khaled Hagag` (`MK`) — `ID // 2502299`
    3. `Renad Ahmed Mowafy` (`RA`) — `ID // 2500751`
    4. `Fatma Alzahraa Atef` (`FA`) — `ID // 2500869`
    5. `Mohamed Ahmed Ghanem` (`MA`) — `ID // 2500172`
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - تقديم سريع لأعضاء **Team #12** مع توضيح إن كل فرد في الفريق شارك في التحليل والتصميم وكتابة ومراجعة الـ SQL ومستعد يتناقش في أي جزء.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** (سؤال موجه لأي عضو) إنت عملت إيه في المشروع أو اشرح لي جدول/استعلام معين؟  
  - **ج:** كل عضو يجهز نفسه يشرح الجزء المخصص له في التقسيمة تحت بالإضافة لفهم الصورة العامة للـ 12 جدول.
- **مطلوب مراجعته من التيم (Review Check):**
  - كل عضو يتأكد من صحة إملاء اسمه الثلاثي ورقم الـ `ID` الجامعي الخاص به بالملّي.

---

### Slide 17 — Thank You (`Questions & Live Demo`)
- **المحتوى المعروض في السلايد (On-Screen Content):**
  - رسالة ختامية جاهزة لبدء العرض الحي على **Microsoft SQL Server (SSMS)** أو داخل واجهة النظام.
  - 3 كروت دخول سريع (`Overview Dashboard` `/`، `Record Match Workflow` `/matches?new=1`، `Live SQL Explorer` `/sql-lab`).
- **فكرة السلايد وإزاي تتشرح في المناقشة (Defense Talking Points):**
  - بنشكر لجنة المناقشة وبنستأذنهم لو حابين نجرب تنفيذ استعلامات أو إدخال مباراة جديدة على الـ GUI أو نفتح ملف `Project_Final_v3.sql` مباشرة على **SSMS**.
- **سؤال متوقع في المناقشة وإجابته (Expected Q&A):**
  - **س:** ممكن تورينا لو حاولنا ندخل لاعب براتب سالب أو تقييم أكبر من 10 في الـ SQL Server هيحصل إيه؟  
  - **ج:** نكون جاهزين ننفذ جملة `INSERT` تجريبية في الـ SSMS أو عبر الـ GUI عشان نوريهم إن الـ `CHECK Constraint` بيمنع القيمة الخاطئة فوراً.
- **مطلوب مراجعته من التيم (Review Check):**
  - التأكد إن الأزرار الثلاثة بتفتح الصفحات المطلوبة بسلاسة من غير أخطاء.

---

## 3. مقترح تقسيم السلايدز على Team #12 للمراجعة والعرض

عشان الوقت يبقى منظم في المناقشة وكل واحد يراجع جزء محدد بدقة، ده تقسيم مقترح ومتوازن:

| العضو | الرقم الجامعي | السلايدز المخصصة للمراجعة والعرض | التركيز في المناقشة |
| :--- | :---: | :--- | :--- |
| **Abdallah Mohamed Farouk** | `2501739` | **Slides 01, 09, 16, 17** | افتتاحية المشروع، ربط التنفيذ الكلي على `SSMS`، إدارة العرض واللايف ديمو النهائي. |
| **Renad Ahmed Mowafy** | `2500751` | **Slides 02, 03, 04** | شرح الـ `Mini-World`، الـ 4 مراحل الهندسية، الأهداف، وحدود النظام (`In/Out of Scope`). |
| **Mostafa Khaled Hagag** | `2502299` | **Slides 05, 06, 07, 08** | قواعد الـ `Chen ERD`، الكيان الضعيف `Prize`، الـ `9 Relationships`، وقواعد الـ `Mapping` إلى 12 جدول. |
| **Mohamed Ahmed Ghanem** | `2500172` | **Slides 10, 11, 12, 13** | قيود الـ `DDL` (`CHECK / UNIQUE / DEFAULT / CASCADE`)، `ALTER TABLE`، وأوامر الـ `DML` (`INSERT / UPDATE / DELETE`). |
| **Fatma Alzahraa Atef** | `2500869` | **Slides 14, 15** | تغطية الـ `DQL` وشرح وتشغيل الـ `SELECT Queries` لايف (`Filtering`, `GROUP BY`, `JOINs`, `Subqueries`). |

---

## 4. قائمة مراجعة سريعة للتيم (Team Feedback Checklist)

يا ريت كل عضو يراجع الـ 5 نقط دول ويبعت ملاحظاته على جروب التيم:
1. [ ] **بيانات التيم (`Slide 16`):** هل اسمك الثلاثي ورقم الـ `ID` الجامعي الخاص بك مكتوبين صح بنسبة 100%؟
2. [ ] **رسمة الـ ERD (`Slide 06`):** هل كل الكيانات (`7 Strong + 1 Weak`) والصفات (`Duration_Days`, `Age`, `Name`) والـ `9 Relationships` مطابقين تماماً لملف التسليم؟
3. [ ] **الـ Relational Schema (`Slide 08`):** هل كل مفاتيح `PK` تحتها خط، و`FK` واضحة، وأسهم العلاقات مظبوطة في الـ 12 جدول؟
4. [ ] **أكواد الـ SQL (`Slides 11, 13, 15`):** هل الأكواد والتعليقات (`-- Query X`) واضحة وتقدر تشرح الجزء بتاعك بسهولة من على الشاشة؟
5. [ ] **العرض بوضع Fullscreen (`[ FULL ]`):** جرب السلايدز على اللابتوب بتاعك بوضع ملء الشاشة (`100%` Zoom) واتأكد إن مفيش أي نص مقصوص أو Scrollbar ظاهر.
