CREATE TYPE "AppointmentStatus" AS ENUM ('BOOKED', 'CANCELLED', 'COMPLETED');

CREATE TABLE "admins" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "admins_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "appointments" (
    "id" UUID NOT NULL,
    "customer_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "email" VARCHAR(255),
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'BOOKED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appointments_one_hour" CHECK ("ends_at" = "starts_at" + INTERVAL '1 hour'),
    CONSTRAINT "appointments_on_the_hour" CHECK (
      date_part('minute', "starts_at") = 0 AND
      date_part('second', "starts_at") = 0
    )
);

CREATE UNIQUE INDEX "admins_email_key" ON "admins"("email");
CREATE INDEX "appointments_starts_at_idx" ON "appointments"("starts_at");
CREATE INDEX "appointments_status_starts_at_idx" ON "appointments"("status", "starts_at");

-- This database constraint is the final guard against concurrent double bookings.
-- Cancelled records remain auditable and do not block a new booking for the slot.
CREATE UNIQUE INDEX "appointments_active_start_key"
ON "appointments"("starts_at")
WHERE "status" IN ('BOOKED', 'COMPLETED');

