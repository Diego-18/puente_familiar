-- CreateTable
CREATE TABLE "funds" (
    "id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "base_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_members" (
    "id" UUID NOT NULL,
    "fund_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "roles" TEXT[],
    "can_contribute" BOOLEAN NOT NULL DEFAULT false,
    "can_request_withdrawal" BOOLEAN NOT NULL DEFAULT false,
    "can_approve_withdrawal" BOOLEAN NOT NULL DEFAULT false,
    "can_view_individual_contributions" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL,
    "joined_at" TIMESTAMPTZ(3) NOT NULL,
    "removed_at" TIMESTAMPTZ(3),

    CONSTRAINT "fund_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fund_invitations" (
    "id" UUID NOT NULL,
    "fund_id" UUID NOT NULL,
    "country" CHAR(2) NOT NULL,
    "document_type" VARCHAR(8) NOT NULL,
    "document_number" VARCHAR(32) NOT NULL,
    "roles" TEXT[],
    "status" TEXT NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "responded_at" TIMESTAMPTZ(3),

    CONSTRAINT "fund_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "fund_id" UUID,
    "action" VARCHAR(64) NOT NULL,
    "entity" VARCHAR(32) NOT NULL,
    "entity_id" UUID NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "funds_created_by_idx" ON "funds"("created_by");

-- CreateIndex
CREATE INDEX "fund_members_user_id_status_idx" ON "fund_members"("user_id", "status");

-- CreateIndex
CREATE INDEX "fund_members_fund_id_status_idx" ON "fund_members"("fund_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "fund_members_fund_id_user_id_key" ON "fund_members"("fund_id", "user_id");

-- CreateIndex
CREATE INDEX "fund_invitations_country_document_type_document_number_stat_idx" ON "fund_invitations"("country", "document_type", "document_number", "status");

-- CreateIndex
CREATE INDEX "fund_invitations_fund_id_status_idx" ON "fund_invitations"("fund_id", "status");

-- CreateIndex
CREATE INDEX "audit_events_fund_id_created_at_idx" ON "audit_events"("fund_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_events_actor_user_id_idx" ON "audit_events"("actor_user_id");

-- AddForeignKey
ALTER TABLE "funds" ADD CONSTRAINT "funds_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_members" ADD CONSTRAINT "fund_members_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_members" ADD CONSTRAINT "fund_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_invitations" ADD CONSTRAINT "fund_invitations_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fund_invitations" ADD CONSTRAINT "fund_invitations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A partir de aquí, escrito a mano: el esquema de Prisma no lo expresa.
ALTER TABLE "funds"
  ADD CONSTRAINT "funds_name_not_blank" CHECK (length(trim("name")) > 0),
  ADD CONSTRAINT "funds_base_currency_usd" CHECK ("base_currency" = 'USD');

ALTER TABLE "fund_members"
  ADD CONSTRAINT "fund_members_roles_valid" CHECK (
    cardinality("roles") >= 1
    AND "roles" <@ ARRAY['contributor', 'administrator', 'beneficiary']::text[]
  ),
  ADD CONSTRAINT "fund_members_approval_needs_admin" CHECK (
    NOT "can_approve_withdrawal" OR 'administrator' = ANY ("roles")
  ),
  ADD CONSTRAINT "fund_members_status_valid" CHECK ("status" IN ('active', 'removed')),
  ADD CONSTRAINT "fund_members_removed_has_date" CHECK (
    "status" <> 'removed' OR "removed_at" IS NOT NULL
  );

ALTER TABLE "fund_invitations"
  ADD CONSTRAINT "fund_invitations_roles_valid" CHECK (
    cardinality("roles") >= 1
    AND "roles" <@ ARRAY['contributor', 'administrator', 'beneficiary']::text[]
  ),
  ADD CONSTRAINT "fund_invitations_status_valid" CHECK (
    "status" IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')
  );

-- Una sola invitación pendiente por documento y fondo (R3).
CREATE UNIQUE INDEX "fund_invitations_one_pending"
  ON "fund_invitations" ("fund_id", "country", "document_type", "document_number")
  WHERE "status" = 'pending';
