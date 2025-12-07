# Prisma Migration Instructions

After adding the `apiKey` field to the `InspectionPlan` model, you need to create and run a migration:

```bash
cd backend
npx prisma migrate dev --name add_api_key_to_inspection_plan
```

This will:
1. Create a migration file
2. Apply the migration to your database
3. Regenerate the Prisma client

**Note:** Existing inspection plans will automatically get a new UUID as their API key when the migration runs (due to the `@default(uuid())` in the schema).

If you need to run this in production:

```bash
npx prisma migrate deploy
```

