CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "sessionVersion" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
ALTER TABLE "Person" ADD COLUMN "privateToUserId" TEXT;
ALTER TABLE "Person" ADD CONSTRAINT "Person_privateToUserId_fkey"
    FOREIGN KEY ("privateToUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
