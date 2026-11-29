-- CreateTable
CREATE TABLE "withdrawals" (
    "id" UUID NOT NULL,
    "fund_id" UUID NOT NULL,
    "beneficiary_user_id" UUID NOT NULL,
    "usd_amount_minor" BIGINT NOT NULL,
    "delivery_currency" CHAR(3) NOT NULL,
    "delivery_amount_minor" BIGINT,
    "rate_applied" DECIMAL(18,8),
    "rate_as_of" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL,
    "rejection_reason" VARCHAR(280),
    "simulated" BOOLEAN NOT NULL DEFAULT false,
    "idempotency_key" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(3) NOT NULL,
    "approved_at" TIMESTAMPTZ(3),
    "disbursed_at" TIMESTAMPTZ(3),
    "decided_by_user_id" UUID,

    CONSTRAINT "withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "withdrawals_fund_id_status_idx" ON "withdrawals"("fund_id", "status");

-- CreateIndex
CREATE INDEX "withdrawals_fund_id_requested_at_idx" ON "withdrawals"("fund_id", "requested_at");

-- CreateIndex
CREATE INDEX "withdrawals_beneficiary_user_id_idx" ON "withdrawals"("beneficiary_user_id");

-- CreateIndex
CREATE INDEX "withdrawals_decided_by_user_id_idx" ON "withdrawals"("decided_by_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "withdrawals_fund_id_idempotency_key_key" ON "withdrawals"("fund_id", "idempotency_key");

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_fund_id_fkey" FOREIGN KEY ("fund_id") REFERENCES "funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_beneficiary_user_id_fkey" FOREIGN KEY ("beneficiary_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "withdrawals" ADD CONSTRAINT "withdrawals_decided_by_user_id_fkey" FOREIGN KEY ("decided_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Restricciones que el esquema de Prisma no expresa (007, D1 a D5).
ALTER TABLE "withdrawals"
    ADD CONSTRAINT "withdrawals_amount_check" CHECK (
        "usd_amount_minor" > 0
        AND ("delivery_amount_minor" IS NULL OR "delivery_amount_minor" > 0)
    ),
    ADD CONSTRAINT "withdrawals_currency_check" CHECK ("delivery_currency" IN ('USD', 'EUR', 'COP', 'ARS', 'MXN', 'BRL')),
    ADD CONSTRAINT "withdrawals_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected', 'cancelled', 'disbursed')),
    ADD CONSTRAINT "withdrawals_fixed_rate_check" CHECK (
        "status" NOT IN ('approved', 'disbursed')
        OR ("delivery_amount_minor" IS NOT NULL AND "rate_applied" IS NOT NULL AND "rate_applied" > 0)
    ),
    ADD CONSTRAINT "withdrawals_rejection_check" CHECK ("status" <> 'rejected' OR "rejection_reason" IS NOT NULL),
    ADD CONSTRAINT "withdrawals_simulated_check" CHECK ("simulated" = ("status" = 'disbursed'));

-- El libro mayor admite ahora el descuento de un retiro desembolsado (007, D3).
ALTER TABLE "ledger_entries"
    DROP CONSTRAINT "ledger_entries_reference_type_check",
    ADD CONSTRAINT "ledger_entries_reference_type_check" CHECK ("reference_type" IN ('contribution', 'reversal', 'withdrawal'));
