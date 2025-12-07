# Public API Documentation

## Overview

The GOQuality Public API allows external systems to submit inspection data using a simple API key authentication system. Each Inspection Plan has a unique API key that can be used to submit inspections without requiring full user authentication.

## Features

- **Simple API Key Authentication**: One API key per Inspection Plan
- **No User Auth Required**: Public endpoint doesn't require JWT tokens
- **Field Name Based**: Submit data using field names (spec names) instead of field IDs
- **Automatic Key Generation**: API keys are automatically generated when plans are created
- **Key Regeneration**: Admins can regenerate API keys if needed

## Authentication

All public API requests require an `X-API-Key` header with the inspection plan's API key.

```
X-API-Key: <your-plan-api-key>
```

## Endpoints

### Submit Inspection

**POST** `/api/public/inspections`

Submit a new inspection using the plan's API key.

**Headers:**
```
X-API-Key: <plan-api-key>
Content-Type: application/json
```

**Request Body:**
```json
{
  "values": [
    {
      "fieldName": "Temperature",
      "value": 35.5
    },
    {
      "fieldName": "Count",
      "value": 100
    },
    {
      "fieldName": "Comments",
      "value": "Good quality produce"
    }
  ]
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "inspection-uuid",
    "planName": "Broccoli Receiving",
    "createdAt": "2025-12-03T18:00:00.000Z",
    "values": [
      {
        "fieldName": "Temperature",
        "value": 35.5
      },
      {
        "fieldName": "Count",
        "value": 100
      }
    ]
  }
}
```

**Error Responses:**

- `401 Unauthorized`: Missing or invalid API key
- `400 Bad Request`: Validation error (missing fields, invalid values)
- `500 Internal Server Error`: Server error

### Get API Key Information

**GET** `/api/inspection-plans/:id/api-key`

Get the API key and usage information for an inspection plan. Requires authentication.

**Headers:**
```
Authorization: Bearer <access-token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "apiKey": "plan-api-key-uuid",
    "planName": "Broccoli Receiving",
    "apiUrl": "http://localhost:3001/api/public/inspections"
  }
}
```

### Regenerate API Key

**POST** `/api/inspection-plans/:id/regenerate-api-key`

Regenerate the API key for an inspection plan. Admin only.

**Headers:**
```
Authorization: Bearer <admin-access-token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "plan-uuid",
    "name": "Broccoli Receiving",
    "apiKey": "new-api-key-uuid"
  },
  "message": "API key regenerated successfully"
}
```

## Field Names

Field names in the API correspond to the **Spec names** defined in the inspection plan. The API is case-insensitive and trims whitespace when matching field names.

To see available fields for a plan, you can:
1. Query the inspection plan via the authenticated API
2. Check the web UI for the plan details
3. Use the error message if a field name is incorrect (it will list available fields)

## Value Types

The API supports the same value types as the internal API:
- **String**: Text values
- **Number**: Integer and decimal values
- **Boolean**: true/false
- **Null**: Empty values

## Example Usage

### cURL

```bash
curl -X POST http://localhost:3001/api/public/inspections \
  -H "X-API-Key: 123e4567-e89b-12d3-a456-426614174000" \
  -H "Content-Type: application/json" \
  -d '{
    "values": [
      {"fieldName": "Temperature", "value": 35.5},
      {"fieldName": "Count", "value": 100},
      {"fieldName": "Score", "value": 8.5}
    ]
  }'
```

### JavaScript/Node.js

```javascript
const response = await fetch('http://localhost:3001/api/public/inspections', {
  method: 'POST',
  headers: {
    'X-API-Key': 'your-plan-api-key',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    values: [
      { fieldName: 'Temperature', value: 35.5 },
      { fieldName: 'Count', value: 100 },
    ],
  }),
});

const data = await response.json();
console.log(data);
```

### Python

```python
import requests

url = 'http://localhost:3001/api/public/inspections'
headers = {
    'X-API-Key': 'your-plan-api-key',
    'Content-Type': 'application/json',
}
data = {
    'values': [
        {'fieldName': 'Temperature', 'value': 35.5},
        {'fieldName': 'Count', 'value': 100},
    ],
}

response = requests.post(url, headers=headers, json=data)
print(response.json())
```

## Security Considerations

1. **API Key Security**: Treat API keys as sensitive credentials. Don't commit them to version control.
2. **HTTPS**: Always use HTTPS in production to protect API keys in transit.
3. **Key Rotation**: Regularly regenerate API keys if they may have been compromised.
4. **Rate Limiting**: Consider implementing rate limiting per API key (future enhancement).

## Migration

After deploying this feature, run the Prisma migration to add the `apiKey` field to existing inspection plans:

```bash
cd backend
npx prisma migrate dev --name add_api_key_to_inspection_plan
```

Existing plans will automatically receive new API keys.

