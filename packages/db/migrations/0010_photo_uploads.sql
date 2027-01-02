ALTER TABLE "app"."photos" ADD COLUMN "phash" bigint;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "phash_q1" integer GENERATED ALWAYS AS (((phash >> 48) & 65535)::integer) STORED;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "phash_q2" integer GENERATED ALWAYS AS (((phash >> 32) & 65535)::integer) STORED;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "phash_q3" integer GENERATED ALWAYS AS (((phash >> 16) & 65535)::integer) STORED;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "phash_q4" integer GENERATED ALWAYS AS (((phash >> 0) & 65535)::integer) STORED;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "has_camera_exif" boolean;--> statement-breakpoint
ALTER TABLE "app"."photos" ADD COLUMN "gps_suggestion" geography(Point, 4326);--> statement-breakpoint
CREATE INDEX "photos_phash_q1_index" ON "app"."photos" USING btree ("phash_q1") WHERE status = 'ready' AND purpose = 'guide';--> statement-breakpoint
CREATE INDEX "photos_phash_q2_index" ON "app"."photos" USING btree ("phash_q2") WHERE status = 'ready' AND purpose = 'guide';--> statement-breakpoint
CREATE INDEX "photos_phash_q3_index" ON "app"."photos" USING btree ("phash_q3") WHERE status = 'ready' AND purpose = 'guide';--> statement-breakpoint
CREATE INDEX "photos_phash_q4_index" ON "app"."photos" USING btree ("phash_q4") WHERE status = 'ready' AND purpose = 'guide';--> statement-breakpoint
CREATE INDEX "photos_uploading_index" ON "app"."photos" USING btree ("created_at") WHERE status = 'uploading';