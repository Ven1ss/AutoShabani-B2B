# LogMicro API Integration Specification

This document outlines the API endpoints that the IT team needs to create in the Tomcat web service to enable real-time product synchronization with the Auto Shabani website.

## Overview

The website needs to receive product updates from LogMicro in real-time. The recommended approach is a **webhook-based push system** where LogMicro sends updates to our endpoint whenever products change.

---

## Required Endpoints

### 1. Webhook Endpoint (Our Side - Already Implemented)

**URL**: `https://nsopdxazbjcopajcylwq.supabase.co/functions/v1/logmicro-sync`

**Method**: `POST`

**Headers**:
```
Content-Type: application/json
X-LogMicro-Secret: <shared_secret_key>
```

**Request Body**:
```json
{
  "action": "upsert" | "delete",
  "products": [
    {
      "code": "WH116",
      "name": "Filter ajri",
      "brand": "WUNDER",
      "oem_number": "1234567890",
      "cross_reference_1": "PA2102",
      "cross_reference_2": "C30005",
      "category": "Filter ajri",
      "purchase_price": 5.50,
      "price": 8.00,
      "stock_quantity": 25,
      "image_url": "https://example.com/images/wh116.jpg"
    }
  ]
}
```

### 2. Full Sync Endpoint (LogMicro Side - IT Team Creates)

**Purpose**: Initial data load and periodic full synchronization

**Our system will call**: `GET /api/products`

**Expected Response**:
```json
{
  "success": true,
  "products": [
    {
      "code": "WH116",
      "name": "Filter ajri",
      "brand": "WUNDER",
      "oem_number": "1234567890",
      "cross_reference_1": "PA2102",
      "cross_reference_2": "C30005",
      "category": "Filter ajri",
      "purchase_price": 5.50,
      "price": 8.00,
      "stock_quantity": 25,
      "image_url": "https://example.com/images/wh116.jpg"
    }
  ],
  "total_count": 1500,
  "last_updated": "2024-01-15T10:30:00Z"
}
```

---

## Data Field Mapping

| LogMicro Field | Website Field | Required | Notes |
|----------------|---------------|----------|-------|
| Article Code | code | ✅ Yes | Unique identifier |
| Product Name | name | ✅ Yes | Display name |
| Brand | brand | ✅ Yes | Manufacturer |
| OEM Number | oem_number | No | Original equipment number |
| Cross Reference 1 | cross_reference_1 | No | Alternative part number |
| Cross Reference 2 | cross_reference_2 | No | Internal reference (hidden from users) |
| Category | category | No | Product category |
| Buy Price | purchase_price | ✅ Yes | Admin only - cost price |
| Sell Price | price | ✅ Yes | Customer price in EUR |
| Stock | stock_quantity | ✅ Yes | Available quantity |
| Image URL | image_url | No | Product image |

---

## Authentication

We will use a **shared secret key** for authentication:

1. IT team generates a secret key
2. Key is stored in our system as `LOGMICRO_API_SECRET`
3. LogMicro includes this in the `X-LogMicro-Secret` header

---

## Real-Time Sync Events

LogMicro should call our webhook when:

| Event | Action | Description |
|-------|--------|-------------|
| Product Created | `upsert` | New product added |
| Product Updated | `upsert` | Price, stock, or details changed |
| Product Deleted | `delete` | Product removed from catalog |
| Stock Changed | `upsert` | Quantity updated (sale, restock) |
| Price Changed | `upsert` | Pricing updated |

---

## Example: LogMicro Webhook Call

```bash
curl -X POST \
  https://nsopdxazbjcopajcylwq.supabase.co/functions/v1/logmicro-sync \
  -H "Content-Type: application/json" \
  -H "X-LogMicro-Secret: your_secret_key_here" \
  -d '{
    "action": "upsert",
    "products": [
      {
        "code": "WH116",
        "name": "Filter ajri",
        "brand": "WUNDER",
        "price": 8.50,
        "stock_quantity": 20
      }
    ]
  }'
```

---

## Response Codes

| Code | Meaning |
|------|---------|
| 200 | Success - products synced |
| 401 | Invalid or missing secret key |
| 400 | Invalid request body |
| 500 | Server error - retry |

---

## Questions for IT Team

1. **Network Access**: Can the Tomcat server reach external URLs (our webhook)?
2. **Trigger Method**: Can LogMicro trigger HTTP calls on data changes, or do we need polling?
3. **Data Format**: Are the field names above correct for your system?
4. **Bulk Updates**: What's the typical number of products that change at once?
5. **Image Hosting**: Where are product images hosted? Can we access them via URL?

---

## Next Steps

1. ✅ Share this document with IT team
2. ⏳ IT team confirms data format and field mapping
3. ⏳ IT team provides the shared secret key
4. ⏳ We store the secret and enable the webhook
5. ⏳ IT team implements the webhook trigger in LogMicro
6. ⏳ Test with sample products
7. ⏳ Enable full production sync
