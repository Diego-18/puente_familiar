-- CreateTable
CREATE TABLE "exchange_rates" (
    "id" UUID NOT NULL,
    "base" CHAR(3) NOT NULL DEFAULT 'USD',
    "quote" CHAR(3) NOT NULL,
    "rate" DECIMAL(18,8) NOT NULL,
    "source_updated_at" TIMESTAMPTZ(3) NOT NULL,
    "fetched_at" TIMESTAMPTZ(3) NOT NULL,
    "source" VARCHAR(32) NOT NULL,

    CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exchange_rates_quote_fetched_at_idx" ON "exchange_rates"("quote", "fetched_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "exchange_rates_quote_source_updated_at_key" ON "exchange_rates"("quote", "source_updated_at");


-- Restricciones que el esquema de Prisma no expresa (005, FR-002 y FR-003)
ALTER TABLE "exchange_rates"
    ADD CONSTRAINT "exchange_rates_base_check" CHECK ("base" = 'USD'),
    ADD CONSTRAINT "exchange_rates_quote_check" CHECK ("quote" IN ('USD', 'EUR', 'COP', 'ARS', 'MXN', 'BRL')),
    ADD CONSTRAINT "exchange_rates_rate_check" CHECK ("rate" > 0);
