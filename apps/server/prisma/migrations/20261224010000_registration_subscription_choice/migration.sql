ALTER TABLE "User" ADD COLUMN "requestedSubscriptionMonths" INTEGER;
ALTER TABLE "User" ADD CONSTRAINT "User_requestedSubscriptionMonths_check"
  CHECK ("requestedSubscriptionMonths" IS NULL OR "requestedSubscriptionMonths" BETWEEN 1 AND 120);
