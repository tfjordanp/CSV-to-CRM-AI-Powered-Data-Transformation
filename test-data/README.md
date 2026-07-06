# Test Data: Arbitrary CSV → CRM CSV

This directory contains test data pairs for validating the CSV conversion system.

## Structure

```
test-data/
├── input/              # Arbitrary CSV files (various formats)
│   ├── 01-facebook-leads.csv
│   ├── 02-google-ads.csv
│   ├── 03-real-estate-crm.csv
│   ├── 04-excel-sales-report.csv
│   ├── 05-marketing-agency.csv
│   ├── 06-manual-spreadsheet.csv
│   └── 07-edge-cases.csv
├── expected-output/    # Expected CRM CSV output for each input
│   ├── 01-facebook-leads.csv
│   ├── 02-google-ads.csv
│   ├── 03-real-estate-crm.csv
│   ├── 04-excel-sales-report.csv
│   ├── 05-marketing-agency.csv
│   ├── 06-manual-spreadsheet.csv
│   └── 07-edge-cases.csv
└── README.md
```

## Test Scenarios

| # | File | Source Format | Key Columns | Challenges |
|---|------|--------------|-------------|------------|
| 1 | `01-facebook-leads` | Facebook Lead Ads | `full_name`, `email`, `phone_number`, `company_name`, `city`, `state`, `country` | Standard mapping, US phone format |
| 2 | `02-google-ads` | Google Ads Lead Form | `Name`, `Email`, `Phone`, `Company Name`, `Location` | UK phone format (+44), location parsing |
| 3 | `03-real-estate-crm` | Real Estate CRM Export | `Client Name`, `Email Address`, `Contact No`, `City`, `State`, `Country` | Indian phone format (+91), custom status mapping (Hot/Warm/Cold → CRM status) |
| 4 | `04-excel-sales-report` | Excel Sales Report | `Customer`, `Email ID`, `Phone Number`, `Organization`, `Location` | Location as combined "City State Country" string, international phones |
| 5 | `05-marketing-agency` | Marketing Agency CSV | `Lead Name`, `Email Address`, `Phone`, `Business Name` | No location data, US phones |
| 6 | `06-manual-spreadsheet` | Manual Spreadsheet | `Full Name`, `Primary Email`, `Contact #`, `Organisation`, `Location (City)`, `State/Province`, `Country Name` | Indian phone without + prefix, custom status mapping |
| 7 | `07-edge-cases` | Edge Cases | Various | Multiple emails/phones (pipe-separated), missing email, missing phone, empty records (should be skipped), German phone format, phone without country code |

## Target CRM CSV Format

All expected outputs follow this schema:

| Column | Description |
|--------|-------------|
| `created_at` | Timestamp (YYYY-MM-DD HH:mm:ss) |
| `name` | Contact full name |
| `email` | Primary email address |
| `country_code` | Phone country code (e.g., +1, +44, +91) |
| `mobile_without_country_code` | Phone number without country code (digits only) |
| `company` | Company/organization name |
| `city` | City |
| `state` | State/province |
| `country` | Country |
| `lead_owner` | Assigned sales rep/lead owner |
| `crm_status` | CRM status (GOOD_LEAD_FOLLOW_UP, DID_NOT_CONNECT, SALE_DONE, etc.) |
| `crm_note` | CRM note |
| `data_source` | Data source identifier |
| `possession_time` | Possession/expected close time |
| `description` | Description |

## Status Mapping Rules

| Input Status | CRM Status |
|-------------|------------|
| Hot / New / Contacted / Qualified | GOOD_LEAD_FOLLOW_UP |
| Warm / Proposal | GOOD_LEAD_FOLLOW_UP |
| Cold | DID_NOT_CONNECT |
| Closed / Won | SALE_DONE |
| (no status / default) | GOOD_LEAD_FOLLOW_UP |

## Edge Case Rules

1. **Multiple emails** (pipe-separated): Use first email, append rest to notes
2. **Multiple phones** (pipe-separated): Use first phone, append rest to notes
3. **Missing email**: Still process if phone is available
4. **Missing phone**: Still process if email is available
5. **Both missing**: Skip the record entirely
6. **Phone without country code**: Default to empty country_code, use full number as mobile_without_country_code
7. **International phone formats**: Parse various formats (US: +1-XXX-XXX-XXXX, UK: +44-XXXX-XXXXXX, DE: +49-XX-XXXX-XXXX, IN: +91-XXXXXXXXXX)
