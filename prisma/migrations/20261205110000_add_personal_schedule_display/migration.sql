ALTER TABLE "User"
ADD COLUMN "showOrganizationShifts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "organizationShiftOrganizationIds" JSONB NOT NULL DEFAULT '[]';

ALTER TABLE "PersonalShift"
ADD COLUMN "unpaidBreakMinutes" INTEGER;
