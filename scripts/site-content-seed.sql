-- Nile CV site: editable content seed (generated from the static HTML)
begin;
truncate table public.site_content, public.skills, public.certificates;
insert into public.site_content (key, value_ar, value_en) values ('hero.pill', 'متاح للتواصل', 'Open to contact');
insert into public.site_content (key, value_ar, value_en) values ('hero.name1', 'محمد صالح', 'Mohamed Salih');
insert into public.site_content (key, value_ar, value_en) values ('hero.name2', 'محمد عبدالرحمن', 'Mohamed Abdelrahman');
insert into public.site_content (key, value_ar, value_en) values ('hero.role', 'مطور مواقع ويب
مطور تطبيقات ويب
واجهات سريعة ونظيفة', 'Web developer
Web app developer
Fast, clean interfaces');
insert into public.site_content (key, value_ar, value_en) values ('hero.lede', 'بدأت تعلّم تطوير الويب سنة 2020، واحدة واحدة: HTML و CSS الأول، بعدهم JavaScript، وبعدين قواعد البيانات في MySQL و PHP، وأخيرًا Bootstrap 5.', 'I started learning web development in 2020, one step at a time: HTML and CSS first, then JavaScript, then databases with MySQL and PHP, and finally Bootstrap 5.');
insert into public.site_content (key, value_ar, value_en) values ('btn_email', 'راسلني على الإيميل', 'Email me');
insert into public.site_content (key, value_ar, value_en) values ('btn_whatsapp', 'واتساب', 'WhatsApp');
insert into public.site_content (key, value_ar, value_en) values ('hero.meta1', '6 شهادات من أكاديمية شيار', '6 certificates from Academy Shiyar');
insert into public.site_content (key, value_ar, value_en) values ('hero.meta2', 'تعلّم من 2020', 'Learning since 2020');
insert into public.site_content (key, value_ar, value_en) values ('contact.email', 'Mohamedsalihmohamed902@gmail.com', 'Mohamedsalihmohamed902@gmail.com');
insert into public.site_content (key, value_ar, value_en) values ('contact.phone_display', '+20 102 219 9563', '+20 102 219 9563');
insert into public.site_content (key, value_ar, value_en) values ('about.title', 'نبذة', 'About');
insert into public.site_content (key, value_ar, value_en) values ('about.sub', 'مين أنا وطريقة شغلي', 'Who I am and how I work');
insert into public.site_content (key, value_ar, value_en) values ('about.stat1_n', '6', '6');
insert into public.site_content (key, value_ar, value_en) values ('about.stat1_l', 'شهادات معتمدة من أكاديمية شيار', 'Certificates from Academy Shiyar');
insert into public.site_content (key, value_ar, value_en) values ('about.stat2_n', '6', '6');
insert into public.site_content (key, value_ar, value_en) values ('about.stat2_l', 'سنين من التعلّم، من 2020', 'Years of learning, since 2020');
insert into public.site_content (key, value_ar, value_en) values ('about.stat3_n', '2020', '2020');
insert into public.site_content (key, value_ar, value_en) values ('about.stat3_l', 'سنة بداية المسار', 'The year the path started');
insert into public.site_content (key, value_ar, value_en) values ('about.p1', 'أنا محمد صالح، مطوّر مواقع وتطبيقات. بدأت تعلّم تطوير الويب سنة 2020، واحدة واحدة: HTML و CSS الأول، بعدهم JavaScript، وبعدين قواعد البيانات في MySQL و PHP، وأخيرًا Bootstrap 5.', 'I''m Mohamed Salih, a web and app developer. I started learning web development in 2020, one step at a time: HTML and CSS first, then JavaScript, then databases with MySQL and PHP, and finally Bootstrap 5.');
insert into public.site_content (key, value_ar, value_en) values ('about.p2', 'كل خطوة في المسار ده ليها شهادة من أكاديمية شيار برقمها، ومدرجة تحت في قسم الشهادات مع ملف الـPDF والتحقق.', 'Every step on that path has a certificate from Academy Shiyar with its own number, listed below with the PDF and a verification link.');
insert into public.site_content (key, value_ar, value_en) values ('about.fact1_t', 'التخصص', 'Focus');
insert into public.site_content (key, value_ar, value_en) values ('about.fact1_d', 'مواقع وتطبيقات ويب', 'Websites & web applications');
insert into public.site_content (key, value_ar, value_en) values ('about.fact2_t', 'التقنيات', 'Stack');
insert into public.site_content (key, value_ar, value_en) values ('about.stack', 'HTML · CSS · JavaScript
PHP · MySQL · Bootstrap', 'HTML · CSS · JavaScript
PHP · MySQL · Bootstrap');
insert into public.site_content (key, value_ar, value_en) values ('about.fact3_t', 'الشهادات', 'Certificates');
insert into public.site_content (key, value_ar, value_en) values ('about.fact3_d', '6 شهادات من أكاديمية شيار', '6 from Academy Shiyar');
insert into public.site_content (key, value_ar, value_en) values ('about.fact4_t', 'التواصل', 'Contact');
insert into public.site_content (key, value_ar, value_en) values ('skills.title', 'المهارات', 'Skills');
insert into public.site_content (key, value_ar, value_en) values ('skills.sub', 'كل مهارة مربوطة بالشهادة اللي تثبتها', 'Each skill tied to the certificate that backs it');
insert into public.site_content (key, value_ar, value_en) values ('work.title', 'الأعمال', 'Work');
insert into public.site_content (key, value_ar, value_en) values ('work.sub', 'مشاريع اشتغلت عليها', 'Projects I''ve built');
insert into public.site_content (key, value_ar, value_en) values ('work.empty_tag', 'قيد الإضافة', 'Coming soon');
insert into public.site_content (key, value_ar, value_en) values ('work.empty_text', 'المشاريع هتتعرض هنا كفيديوهات: صورة من الشغل، اسم المشروع، سطر واحد عنه، والفيديو يفتح بالدوس عليه.', 'Projects will appear here as videos: a frame from the work, the project name, one line about it, and the video opens on click.');
insert into public.site_content (key, value_ar, value_en) values ('certs.title', 'الشهادات', 'Certificates');
insert into public.site_content (key, value_ar, value_en) values ('certs.sub', '6 شهادات من أكاديمية شيار — كل واحدة برقمها وملفها', '6 from Academy Shiyar — each with its number and PDF');
insert into public.site_content (key, value_ar, value_en) values ('contact.title', 'خلّينا نتكلم', 'Let''s talk');
insert into public.site_content (key, value_ar, value_en) values ('contact.lede', 'لو عندك مشروع أو شغلانة محتاج فيها مبرمج، ابعتلي على الإيميل وهرد عليك.', 'If you have a project or a role that needs a developer, email me and I''ll reply.');
insert into public.site_content (key, value_ar, value_en) values ('footer.name', 'محمد صالح محمد عبدالرحمن', 'Mohamed Salih Mohamed Abdelrahman');
insert into public.site_content (key, value_ar, value_en) values ('contact.whatsapp', '201022199563', '201022199563');
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('HTML', 'بناء صفحات الويب من الصفر، عناصر دلالية وهيكل سليم.', 'Pages built from scratch, semantic elements and sound structure.', 'CSC-20200820-1256', 0);
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('CSS', 'تنسيق وتصميم الواجهات، وتجربة متوافقة مع الموبايل.', 'Layout and interface design that holds up on mobile.', 'CSC-20201017-4558', 1);
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('JavaScript', 'تفاعل الصفحة مع المستخدم ومعالجة البيانات في المتصفح.', 'Interactive pages and in-browser data handling.', 'CSC-20210216-5901', 2);
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('MySQL', 'تصميم قواعد البيانات وكتابة استعلامات SQL.', 'Database design and SQL queries.', 'CSC-20210505-5045', 3);
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('PHP', 'ربط الواجهة بقاعدة البيانات وبناء تطبيقات ويب.', 'Wiring interfaces to databases and building web apps.', 'CSC-20230415-4851', 4);
insert into public.skills (name, desc_ar, desc_en, cert_no, sort_order) values ('Bootstrap 5', 'بناء واجهات سريعة ومتجاوبة بمكوّنات جاهزة.', 'Fast responsive interfaces from ready components.', 'CSC-20231121-4602', 5);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Master HTML', 'أكاديمية شيار · 20 أغسطس 2020', 'Academy Shiyar · 20 Aug 2020', 'CSC-20200820-1256', 'assets/certs/master-html.pdf', 'assets/certs/thumbs/master-html.jpg', 'https://academy.codershiyar.com', 0);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Master CSS', 'أكاديمية شيار · 17 أكتوبر 2020', 'Academy Shiyar · 17 Oct 2020', 'CSC-20201017-4558', 'assets/certs/master-css.pdf', 'assets/certs/thumbs/master-css.jpg', 'https://academy.codershiyar.com', 1);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Master JavaScript Development', 'أكاديمية شيار · 16 فبراير 2021', 'Academy Shiyar · 16 Feb 2021', 'CSC-20210216-5901', 'assets/certs/master-javascript.pdf', 'assets/certs/thumbs/master-javascript.jpg', 'https://academy.codershiyar.com', 2);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Master SQL — MySQL', 'أكاديمية شيار · 5 مايو 2021', 'Academy Shiyar · 5 May 2021', 'CSC-20210505-5045', 'assets/certs/master-sql-mysql.pdf', 'assets/certs/thumbs/master-sql-mysql.jpg', 'https://academy.codershiyar.com', 3);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Master PHP Web Development', 'أكاديمية شيار · 15 أبريل 2023', 'Academy Shiyar · 15 Apr 2023', 'CSC-20230415-4851', 'assets/certs/master-php.pdf', 'assets/certs/thumbs/master-php.jpg', 'https://academy.codershiyar.com', 4);
insert into public.certificates (title, meta_ar, meta_en, number, pdf_url, thumb_url, verify_url, sort_order) values ('Bootstrap 5', 'أكاديمية شيار · 21 نوفمبر 2023', 'Academy Shiyar · 21 Nov 2023', 'CSC-20231121-4602', 'assets/certs/bootstrap-5.pdf', 'assets/certs/thumbs/bootstrap-5.jpg', 'https://academy.codershiyar.com', 5);
commit;
