-- 0001: the original 31 SARAS tables, unchanged (from drizzle/0000_saras_initial.sql).
CREATE TABLE "admin_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'admin' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "blogs" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"description" text,
	"content" text,
	"featured_image" text,
	"author" text,
	"pdf_file" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"meta_description" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "blogs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "cms_pages" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"eyebrow" text,
	"subtitle" text,
	"hero_image" text,
	"hero_image_alt" text,
	"template" text DEFAULT 'default' NOT NULL,
	"blocks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"content" text,
	"show_in_nav" boolean DEFAULT false NOT NULL,
	"nav_label" text,
	"nav_order" integer DEFAULT 0 NOT NULL,
	"show_in_footer" boolean DEFAULT false NOT NULL,
	"footer_group" text,
	"meta_title" text,
	"meta_description" text,
	"og_image" text,
	"keywords" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"no_index" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"updated_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_pages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "consultancies" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"destination" text,
	"location" text,
	"city" text,
	"district" text,
	"street" text,
	"country" text,
	"featured_image" text,
	"logo" text,
	"logo_source" text,
	"logo_verified" boolean DEFAULT false NOT NULL,
	"description" text,
	"meta_description" text,
	"contact" text,
	"website_url" text,
	"google_map_url" text,
	"video_url" text,
	"pinned" boolean DEFAULT false NOT NULL,
	"order_no" integer,
	"is_verified" boolean DEFAULT false NOT NULL,
	"courses" jsonb,
	"created_at" timestamp with time zone,
	CONSTRAINT "consultancies_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"subject" text,
	"message" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"admin_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "degree_disciplines" (
	"degree_id" integer NOT NULL,
	"discipline_id" integer NOT NULL,
	CONSTRAINT "degree_disciplines_degree_id_discipline_id_pk" PRIMARY KEY("degree_id","discipline_id")
);
--> statement-breakpoint
CREATE TABLE "degrees" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"short_name" text,
	"description" text,
	"content" text,
	"featured_image" text,
	"meta_description" text,
	"order_no" integer,
	"created_at" timestamp with time zone,
	CONSTRAINT "degrees_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "disciplines" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"content" text,
	"featured_image" text,
	"meta_description" text,
	"order_no" integer,
	CONSTRAINT "disciplines_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "districts" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "districts_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text,
	"description" text,
	"meta_description" text,
	"content" text,
	"image" text,
	"event_host" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"order_no" integer,
	"created_at" timestamp with time zone,
	CONSTRAINT "events_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "exam_papers" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"paper_kind" text NOT NULL,
	"education_level" text NOT NULL,
	"board_or_body" text,
	"institution_id" integer,
	"university_id" integer,
	"degree_id" integer,
	"exam_id" integer,
	"program_name" text,
	"subject" text NOT NULL,
	"subject_code" text,
	"exam_year" integer NOT NULL,
	"exam_year_bs" text,
	"exam_cycle" text,
	"semester" text,
	"full_marks" integer,
	"pass_marks" integer,
	"duration_minutes" integer,
	"questions_content" text,
	"pdf_url" text,
	"has_solution" boolean DEFAULT false NOT NULL,
	"solution_content" text,
	"solution_pdf_url" text,
	"solution_verified" boolean DEFAULT false NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text,
	"authenticity_verified" boolean DEFAULT false NOT NULL,
	"verified_at" timestamp with time zone,
	"verification_note" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"meta_description" text,
	"download_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "exam_papers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category_name" text,
	"level_name" text,
	"description" text,
	"meta_description" text,
	"affiliation" jsonb,
	"conducted_by" text,
	"syllabus" text,
	"past_question" text,
	"exam_type" text,
	"full_marks" text,
	"pass_marks" text,
	"questions_count" text,
	"question_type" text,
	"duration" text,
	"normal_fee" text,
	"late_fee" text,
	"exam_date" text,
	"opening_date" text,
	"closing_date" text,
	"status" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "exams_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "institution_degrees" (
	"institution_id" integer NOT NULL,
	"degree_id" integer NOT NULL,
	CONSTRAINT "institution_degrees_institution_id_degree_id_pk" PRIMARY KEY("institution_id","degree_id")
);
--> statement-breakpoint
CREATE TABLE "institution_scores" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" text DEFAULT 'institution' NOT NULL,
	"entity_id" integer NOT NULL,
	"academic_performance" integer,
	"academic_verified" boolean DEFAULT false NOT NULL,
	"academic_note" text,
	"academic_source" text,
	"infrastructure" integer,
	"infrastructure_verified" boolean DEFAULT false NOT NULL,
	"infrastructure_note" text,
	"infrastructure_source" text,
	"faculty_quality" integer,
	"faculty_verified" boolean DEFAULT false NOT NULL,
	"faculty_note" text,
	"faculty_source" text,
	"course_availability" integer,
	"course_verified" boolean DEFAULT false NOT NULL,
	"course_note" text,
	"course_source" text,
	"practical_extracurricular" integer,
	"practical_verified" boolean DEFAULT false NOT NULL,
	"practical_note" text,
	"practical_source" text,
	"student_support" integer,
	"support_verified" boolean DEFAULT false NOT NULL,
	"support_note" text,
	"support_source" text,
	"accessibility_environment" integer,
	"accessibility_verified" boolean DEFAULT false NOT NULL,
	"accessibility_note" text,
	"accessibility_source" text,
	"weights" jsonb,
	"overall_score" integer,
	"verified_criteria_count" integer DEFAULT 0 NOT NULL,
	"methodology_version" text DEFAULT '1.0' NOT NULL,
	"last_verified_at" timestamp with time zone,
	"updated_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institution_universities" (
	"institution_id" integer NOT NULL,
	"university_id" integer NOT NULL,
	CONSTRAINT "institution_universities_institution_id_university_id_pk" PRIMARY KEY("institution_id","university_id")
);
--> statement-breakpoint
CREATE TABLE "institutions" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"levels" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"institute_type" text,
	"established_year" integer,
	"website_url" text,
	"featured_img" text,
	"logo" text,
	"logo_source" text,
	"logo_verified" boolean DEFAULT false NOT NULL,
	"brochure" text,
	"description" text,
	"content" text,
	"meta_description" text,
	"faqs" jsonb,
	"fee_structure" text,
	"placement" text,
	"scholarship" text,
	"facilities" jsonb,
	"gallery" jsonb,
	"programs" jsonb,
	"contacts" jsonb,
	"admissions" jsonb,
	"rankings" jsonb,
	"boards" jsonb,
	"streams" jsonb,
	"google_map_url" text,
	"district" text,
	"city" text,
	"street" text,
	"country" text,
	"school_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"age_group_label" text,
	"min_age_months" integer,
	"max_age_months" integer,
	"classes_offered" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"curriculum_type" text,
	"learning_environment" text,
	"has_transportation" boolean,
	"transportation_verified" boolean DEFAULT false NOT NULL,
	"transportation_note" text,
	"admission_requirements" text,
	"admission_status" text DEFAULT 'unverified' NOT NULL,
	"admission_deadline" text,
	"admission_url" text,
	"faculty_info" text,
	"faculty_verified" boolean DEFAULT false NOT NULL,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_at" timestamp with time zone,
	"source_url" text,
	"source_note" text,
	"order_no" integer,
	"is_verified" boolean DEFAULT false NOT NULL,
	"is_referable" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone,
	CONSTRAINT "institutions_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "landing_sections" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"eyebrow" text,
	"title" text,
	"title_line_2" text,
	"subtitle" text,
	"primary_cta_label" text,
	"primary_cta_href" text,
	"secondary_cta_label" text,
	"secondary_cta_href" text,
	"image_url" text,
	"image_alt" text,
	"is_visible" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_categories" (
	"id" integer PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"parent_id" integer,
	"position" integer DEFAULT 0 NOT NULL,
	"materials_count" integer DEFAULT 0 NOT NULL,
	"hearts_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_files" (
	"id" integer PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"file_url" text,
	"category_id" integer NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_premium" boolean DEFAULT false NOT NULL,
	"hearts_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"original_name" text NOT NULL,
	"url" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"category" text DEFAULT 'image' NOT NULL,
	"alt_text" text,
	"source_url" text,
	"uploaded_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_url_unique" UNIQUE("url")
);
--> statement-breakpoint
CREATE TABLE "news" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"meta_description" text,
	"category" text,
	"featured_image" text,
	"pdf_file" text,
	"author" text,
	"college_name" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "news_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "popular_searches" (
	"id" serial PRIMARY KEY NOT NULL,
	"term" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "popular_searches_term_unique" UNIQUE("term")
);
--> statement-breakpoint
CREATE TABLE "programs" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"code" text,
	"duration" text,
	"credits" text,
	"language" text,
	"eligibility_criteria" text,
	"fee" text,
	"curriculum" text,
	"learning_outcomes" text,
	"delivery_type" text,
	"delivery_mode" text,
	"careers" text,
	"meta_description" text,
	"level_name" text,
	"degrees" jsonb,
	"universities" jsonb,
	"created_at" timestamp with time zone,
	CONSTRAINT "programs_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "scholarships" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text,
	"description" text,
	"amount" text,
	"application_deadline" text,
	"author" text,
	"contact_info" text,
	"meta_description" text,
	"featured_image" text,
	"order_no" integer,
	"created_at" timestamp with time zone,
	CONSTRAINT "scholarships_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "short_courses" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"thumbnail_image" text,
	"price" text,
	"duration" text,
	"is_featured" boolean DEFAULT false NOT NULL,
	"likes_count" integer DEFAULT 0 NOT NULL,
	"institution_name" text,
	"location" text,
	"course_type" text,
	"content" text,
	"class_time" text,
	"start_date" text,
	"class_days" text,
	"seats_available" integer,
	"meta_description" text,
	"is_premium" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone,
	CONSTRAINT "short_courses_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "site_config" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "study_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"education_level" text NOT NULL,
	"institution_id" integer,
	"university_id" integer,
	"degree_id" integer,
	"program_name" text,
	"academic_year" text,
	"semester" text,
	"subject" text NOT NULL,
	"chapter_number" integer,
	"chapter_title" text,
	"topic" text,
	"note_type" text DEFAULT 'chapter_note' NOT NULL,
	"summary" text,
	"content" text,
	"key_concepts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"formulas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"questions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cover_image" text,
	"pdf_url" text,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"author_name" text,
	"reviewer_name" text,
	"source_reference" text,
	"source_url" text,
	"is_verified" boolean DEFAULT false NOT NULL,
	"verified_at" timestamp with time zone,
	"status" text DEFAULT 'draft' NOT NULL,
	"meta_description" text,
	"view_count" integer DEFAULT 0 NOT NULL,
	"download_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "study_notes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "universities" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"fullname" text NOT NULL,
	"country" text,
	"state" text,
	"city" text,
	"street" text,
	"postal_code" text,
	"established_on" text,
	"type_of_institute" text,
	"qs_ranking" integer,
	"the_ranking" text,
	"order_no" integer,
	"description" text,
	"meta_description" text,
	"logo" text,
	"logo_source" text,
	"logo_verified" boolean DEFAULT false NOT NULL,
	"featured_image" text,
	"contact" jsonb,
	"videos" jsonb,
	"gallery" jsonb,
	"programs" jsonb,
	"levels" jsonb,
	"verification_status" text DEFAULT 'unverified' NOT NULL,
	"verified_at" timestamp with time zone,
	"source_url" text,
	"created_at" timestamp with time zone,
	"updated_at" timestamp with time zone,
	CONSTRAINT "universities_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "vacancies" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"organization" text,
	"description" text,
	"content" text,
	"featured_image" text,
	"pdf_file" text,
	"meta_description" text,
	"author" text,
	"job_type" text,
	"work_mode" text,
	"location" text,
	"stipend" text,
	"category" text,
	"deadline" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "vacancies_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "videos" (
	"id" integer PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"yt_link" text,
	"featured_image" text,
	"description" text,
	"meta_description" text,
	"category_name" text,
	"created_at" timestamp with time zone,
	CONSTRAINT "videos_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_user_id_admin_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."admin_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_sessions_user_idx" ON "admin_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "admin_sessions_expires_idx" ON "admin_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "cms_pages_status_idx" ON "cms_pages" USING btree ("status");--> statement-breakpoint
CREATE INDEX "exam_papers_kind_idx" ON "exam_papers" USING btree ("paper_kind");--> statement-breakpoint
CREATE INDEX "exam_papers_year_idx" ON "exam_papers" USING btree ("exam_year");--> statement-breakpoint
CREATE INDEX "exam_papers_subject_idx" ON "exam_papers" USING btree ("subject");--> statement-breakpoint
CREATE INDEX "exam_papers_level_idx" ON "exam_papers" USING btree ("education_level");--> statement-breakpoint
CREATE INDEX "exam_papers_status_idx" ON "exam_papers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "exam_papers_university_idx" ON "exam_papers" USING btree ("university_id");--> statement-breakpoint
CREATE INDEX "exam_papers_degree_idx" ON "exam_papers" USING btree ("degree_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institution_scores_entity_uidx" ON "institution_scores" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "institutions_district_idx" ON "institutions" USING btree ("district");--> statement-breakpoint
CREATE INDEX "institutions_type_idx" ON "institutions" USING btree ("institute_type");--> statement-breakpoint
CREATE INDEX "institutions_admission_status_idx" ON "institutions" USING btree ("admission_status");--> statement-breakpoint
CREATE INDEX "media_assets_category_idx" ON "media_assets" USING btree ("category");--> statement-breakpoint
CREATE INDEX "study_notes_level_idx" ON "study_notes" USING btree ("education_level");--> statement-breakpoint
CREATE INDEX "study_notes_subject_idx" ON "study_notes" USING btree ("subject");--> statement-breakpoint
CREATE INDEX "study_notes_status_idx" ON "study_notes" USING btree ("status");--> statement-breakpoint
CREATE INDEX "study_notes_degree_idx" ON "study_notes" USING btree ("degree_id");--> statement-breakpoint
CREATE INDEX "study_notes_university_idx" ON "study_notes" USING btree ("university_id");--> statement-breakpoint
CREATE INDEX "study_notes_institution_idx" ON "study_notes" USING btree ("institution_id");