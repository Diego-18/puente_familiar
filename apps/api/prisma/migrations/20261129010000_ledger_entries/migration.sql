-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "fund_id" UUID NOT NULL,
    "direction" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "usd_amount_minor" BIGINT NOT NULL,
    "rate_applied" DECIMAL(18,8),
    "rate_as_of" TIMESTAMPTZ(3),
    "source" TEXT NOT NULL,
    "reference_type" TEXT NOT NULL,
    "reference_id" UUID NOT NULL,
    "actor_user_id" UUID NOT NULL,
    "idempotency_key" UUID,
    "note" VARCHAR(280),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ledger_entries_fund_id_reference_type_created_at_idx" ON "ledger_entries"("fund_id", "reference_type", "created_at");

-- CreateIndex
CREATE INDEX "ledger_entries_actor_user_id_idx" ON "ledger_entries"("actor_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_fund_id_idempotency_key_key" ON "ledger_entries"("fund_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_reference_type_reference_id_direction_key" ON "ledger_entries"("reference_type", "reference_id", "direction");

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Restricciones que el esquema de Prisma no expresa (006, D1 a D6). `007` amplía
-- los tipos de referencia con `withdrawal`.
ALTER TABLE "ledger_entries"
    ADD CONSTRAINT "ledger_entries_direction_check" CHECK ("direction" IN ('CREDIT', 'DEBIT')),
    ADD CONSTRAINT "ledger_entries_amount_check" CHECK ("amount_minor" > 0 AND "usd_amount_minor" > 0),
    ADD CONSTRAINT "ledger_entries_currency_check" CHECK ("currency" IN ('USD', 'EUR', 'COP', 'ARS', 'MXN', 'BRL')),
    ADD CONSTRAINT "ledger_entries_rate_check" CHECK (
        ("currency" = 'USD' AND "rate_applied" IS NULL AND "rate_as_of" IS NULL)
        OR ("currency" <> 'USD' AND "rate_applied" > 0 AND "rate_as_of" IS NOT NULL)
    ),
    ADD CONSTRAINT "ledger_entries_source_check" CHECK ("source" = 'SIMULATED'),
    ADD CONSTRAINT "ledger_entries_reference_type_check" CHECK ("reference_type" IN ('contribution', 'reversal'));
