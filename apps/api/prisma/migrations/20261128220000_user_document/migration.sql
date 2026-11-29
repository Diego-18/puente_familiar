-- AlterTable
ALTER TABLE "users" ADD COLUMN     "country" CHAR(2),
ADD COLUMN     "document_number" VARCHAR(32),
ADD COLUMN     "document_registered_at" TIMESTAMPTZ(3),
ADD COLUMN     "document_type" VARCHAR(8);

-- CreateIndex
CREATE UNIQUE INDEX "users_country_document_type_document_number_key" ON "users"("country", "document_type", "document_number");


-- CHECK escrito a mano: el esquema de Prisma no lo expresa.
ALTER TABLE "users" ADD CONSTRAINT "users_document_all_or_none"
  CHECK (num_nonnulls("country", "document_type", "document_number", "document_registered_at") IN (0, 4));
