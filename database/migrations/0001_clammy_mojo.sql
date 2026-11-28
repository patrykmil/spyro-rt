ALTER TABLE "chargers" ADD COLUMN "latitude" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "chargers" ADD COLUMN "longitude" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "chargers" SET "latitude" = 51.5007, "longitude" = -0.1246 WHERE "id" = '11111111-1111-4111-8111-111111111111';--> statement-breakpoint
UPDATE "chargers" SET "latitude" = 53.4808, "longitude" = -2.2426 WHERE "id" = '22222222-2222-4222-8222-222222222222';--> statement-breakpoint
UPDATE "chargers" SET "latitude" = 51.4495, "longitude" = -2.5978 WHERE "id" = '33333333-3333-4333-8333-333333333333';--> statement-breakpoint
ALTER TABLE "chargers" ALTER COLUMN "latitude" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "chargers" ALTER COLUMN "longitude" DROP DEFAULT;
