from database import node_exists, insert_node, insert_edge

NODES: list[dict] = [
    # ── Borrowers ────────────────────────────────────────────────────────────
    {"id": "borrower_001", "type": "Borrower", "properties": {
        "name": "John Smith", "ssn_last4": "4521", "date_of_birth": "1978-03-15",
        "annual_income": 145000, "employment_status": "employed",
        "employer": "TechCorp Solutions", "job_title": "Senior Software Engineer",
        "years_employed": 7, "monthly_debt_payments": 1850,
        "debt_to_income_ratio": 0.153, "marital_status": "married",
        "email": "jsmith@email.com", "phone": "512-555-0101",
    }},
    {"id": "borrower_002", "type": "Borrower", "properties": {
        "name": "Sarah Johnson", "ssn_last4": "7832", "date_of_birth": "1985-07-22",
        "annual_income": 210000, "employment_status": "self_employed",
        "employer": "Johnson Consulting LLC", "job_title": "Principal Consultant",
        "years_employed": 10, "monthly_debt_payments": 2200,
        "debt_to_income_ratio": 0.126, "marital_status": "single",
        "email": "sarah.j@consulting.com", "phone": "303-555-0202",
    }},
    {"id": "borrower_003", "type": "Borrower", "properties": {
        "name": "Michael Chen", "ssn_last4": "2967", "date_of_birth": "1958-11-08",
        "annual_income": 78000, "employment_status": "retired",
        "employer": "Retired (Former: Boeing)", "job_title": "Retired Aerospace Engineer",
        "years_employed": 0, "monthly_debt_payments": 1200,
        "debt_to_income_ratio": 0.185, "marital_status": "widowed",
        "email": "mchen@gmail.com", "phone": "206-555-0303",
    }},
    {"id": "borrower_004", "type": "Borrower", "properties": {
        "name": "Emily Davis", "ssn_last4": "5543", "date_of_birth": "1990-04-30",
        "annual_income": 68000, "employment_status": "employed",
        "employer": "Miami-Dade Public Schools", "job_title": "High School Teacher",
        "years_employed": 6, "monthly_debt_payments": 950,
        "debt_to_income_ratio": 0.167, "marital_status": "married",
        "email": "emily.davis@school.edu", "phone": "305-555-0404",
    }},
    {"id": "borrower_005", "type": "Borrower", "properties": {
        "name": "Robert Davis", "ssn_last4": "8891", "date_of_birth": "1988-09-12",
        "annual_income": 95000, "employment_status": "employed",
        "employer": "Davis & Partners CPA", "job_title": "Senior Accountant",
        "years_employed": 9, "monthly_debt_payments": 1100,
        "debt_to_income_ratio": 0.139, "marital_status": "married",
        "email": "robert.davis@cpa.com", "phone": "305-555-0405",
    }},

    # ── Properties ────────────────────────────────────────────────────────────
    {"id": "property_001", "type": "Property", "properties": {
        "address": "123 Oak Street", "city": "Austin", "state": "TX",
        "zip_code": "78701", "property_type": "single_family",
        "square_footage": 2850, "bedrooms": 4, "bathrooms": 3,
        "year_built": 2005, "estimated_value": 485000,
        "last_sale_price": 320000, "last_sale_date": "2015-06-15",
        "lot_size_sqft": 7200, "garage": True, "pool": False,
    }},
    {"id": "property_002", "type": "Property", "properties": {
        "address": "456 Maple Avenue Unit 8B", "city": "Denver", "state": "CO",
        "zip_code": "80202", "property_type": "condominium",
        "square_footage": 1420, "bedrooms": 2, "bathrooms": 2,
        "year_built": 2012, "estimated_value": 325000,
        "last_sale_price": 245000, "last_sale_date": "2018-03-20",
        "lot_size_sqft": 0, "garage": True, "pool": True,
    }},
    {"id": "property_003", "type": "Property", "properties": {
        "address": "789 Pine Road", "city": "Seattle", "state": "WA",
        "zip_code": "98101", "property_type": "single_family",
        "square_footage": 3400, "bedrooms": 5, "bathrooms": 4,
        "year_built": 1998, "estimated_value": 720000,
        "last_sale_price": 480000, "last_sale_date": "2010-09-10",
        "lot_size_sqft": 9800, "garage": True, "pool": False,
    }},
    {"id": "property_004", "type": "Property", "properties": {
        "address": "321 Elm Street", "city": "Miami", "state": "FL",
        "zip_code": "33101", "property_type": "townhouse",
        "square_footage": 1960, "bedrooms": 3, "bathrooms": 2,
        "year_built": 2008, "estimated_value": 395000,
        "last_sale_price": 275000, "last_sale_date": "2016-11-05",
        "lot_size_sqft": 2400, "garage": True, "pool": False,
    }},
    {"id": "property_005", "type": "Property", "properties": {
        "address": "555 Cedar Boulevard", "city": "Chicago", "state": "IL",
        "zip_code": "60601", "property_type": "single_family",
        "square_footage": 2100, "bedrooms": 3, "bathrooms": 2,
        "year_built": 1985, "estimated_value": 275000,
        "last_sale_price": 220000, "last_sale_date": "2019-02-28",
        "lot_size_sqft": 5500, "garage": True, "pool": False,
    }},

    # ── Lenders ───────────────────────────────────────────────────────────────
    {"id": "lender_001", "type": "Lender", "properties": {
        "name": "First National Bank", "institution_type": "commercial_bank",
        "license_number": "FNB-TX-001", "headquarters": "Dallas, TX",
        "states_licensed": ["TX", "CO", "WA", "IL", "FL"],
        "max_ltv": 0.85, "max_cltv": 0.90,
        "min_credit_score": 640, "min_loan_amount": 25000, "max_loan_amount": 500000,
    }},
    {"id": "lender_002", "type": "Lender", "properties": {
        "name": "Pacific Coast Lending", "institution_type": "mortgage_company",
        "license_number": "PCL-CA-002", "headquarters": "San Francisco, CA",
        "states_licensed": ["CO", "WA", "CA", "OR"],
        "max_ltv": 0.80, "max_cltv": 0.85,
        "min_credit_score": 660, "min_loan_amount": 50000, "max_loan_amount": 750000,
    }},
    {"id": "lender_003", "type": "Lender", "properties": {
        "name": "Heartland Credit Union", "institution_type": "credit_union",
        "license_number": "HCU-FL-003", "headquarters": "Orlando, FL",
        "states_licensed": ["FL", "GA", "SC"],
        "max_ltv": 0.90, "max_cltv": 0.95,
        "min_credit_score": 620, "min_loan_amount": 10000, "max_loan_amount": 300000,
    }},

    # ── Loans ─────────────────────────────────────────────────────────────────
    {"id": "loan_001", "type": "Loan", "properties": {
        "loan_number": "FNB-HELOC-2021-0045", "loan_type": "HELOC",
        "credit_line_amount": 100000, "current_balance": 85000,
        "drawn_amount": 85000, "available_credit": 15000,
        "interest_rate": 0.0725, "rate_type": "variable",
        "index": "Prime", "margin": 0.0025,
        "draw_period_months": 120, "repayment_period_months": 240,
        "status": "active", "origination_date": "2021-03-10", "maturity_date": "2051-03-10",
        "ltv_ratio": 0.175, "cltv_ratio": 0.175,
        "monthly_payment": 638.54, "purpose": "home_improvement",
    }},
    {"id": "loan_002", "type": "Loan", "properties": {
        "loan_number": "PCL-HEL-2022-0128", "loan_type": "HEL",
        "credit_line_amount": None, "current_balance": 52400,
        "drawn_amount": 60000, "available_credit": 0,
        "interest_rate": 0.0695, "rate_type": "fixed",
        "index": None, "margin": None,
        "draw_period_months": None, "repayment_period_months": 180,
        "status": "active", "origination_date": "2022-07-15", "maturity_date": "2037-07-15",
        "ltv_ratio": 0.185, "cltv_ratio": 0.185,
        "monthly_payment": 536.28, "purpose": "debt_consolidation",
    }},
    {"id": "loan_003", "type": "Loan", "properties": {
        "loan_number": "FNB-HELOC-2020-0012", "loan_type": "HELOC",
        "credit_line_amount": 200000, "current_balance": 148500,
        "drawn_amount": 150000, "available_credit": 50000,
        "interest_rate": 0.0750, "rate_type": "variable",
        "index": "Prime", "margin": 0.0050,
        "draw_period_months": 120, "repayment_period_months": 240,
        "status": "active", "origination_date": "2020-11-20", "maturity_date": "2050-11-20",
        "ltv_ratio": 0.208, "cltv_ratio": 0.208,
        "monthly_payment": 1162.50, "purpose": "home_improvement",
    }},
    {"id": "loan_004", "type": "Loan", "properties": {
        "loan_number": "HCU-HEL-2019-0067", "loan_type": "HEL",
        "credit_line_amount": None, "current_balance": 0,
        "drawn_amount": 45000, "available_credit": 0,
        "interest_rate": 0.0599, "rate_type": "fixed",
        "index": None, "margin": None,
        "draw_period_months": None, "repayment_period_months": 120,
        "status": "closed", "origination_date": "2019-04-01",
        "maturity_date": "2029-04-01", "paid_off_date": "2024-01-15",
        "ltv_ratio": 0.114, "cltv_ratio": 0.114,
        "monthly_payment": 0, "purpose": "home_improvement",
    }},
    {"id": "loan_005", "type": "Loan", "properties": {
        "loan_number": "FNB-HEL-2022-0291", "loan_type": "HEL",
        "credit_line_amount": None, "current_balance": 48750,
        "drawn_amount": 55000, "available_credit": 0,
        "interest_rate": 0.0825, "rate_type": "fixed",
        "index": None, "margin": None,
        "draw_period_months": None, "repayment_period_months": 120,
        "status": "delinquent", "origination_date": "2022-01-05", "maturity_date": "2032-01-05",
        "ltv_ratio": 0.200, "cltv_ratio": 0.200,
        "monthly_payment": 672.44, "days_past_due": 93,
        "purpose": "investment_property",
    }},

    # ── Credit Scores (2 bureaus per borrower) ────────────────────────────────
    {"id": "cs_001_eq", "type": "CreditScore", "properties": {"score": 724, "bureau": "Equifax", "score_model": "FICO Score 8", "score_date": "2024-01-15", "score_category": "good"}},
    {"id": "cs_001_tu", "type": "CreditScore", "properties": {"score": 718, "bureau": "TransUnion", "score_model": "FICO Score 8", "score_date": "2024-01-15", "score_category": "good"}},
    {"id": "cs_002_eq", "type": "CreditScore", "properties": {"score": 782, "bureau": "Equifax", "score_model": "FICO Score 8", "score_date": "2024-02-10", "score_category": "excellent"}},
    {"id": "cs_002_tu", "type": "CreditScore", "properties": {"score": 791, "bureau": "TransUnion", "score_model": "FICO Score 8", "score_date": "2024-02-10", "score_category": "excellent"}},
    {"id": "cs_003_eq", "type": "CreditScore", "properties": {"score": 681, "bureau": "Equifax", "score_model": "FICO Score 8", "score_date": "2023-11-20", "score_category": "good"}},
    {"id": "cs_003_tu", "type": "CreditScore", "properties": {"score": 675, "bureau": "TransUnion", "score_model": "FICO Score 8", "score_date": "2023-11-20", "score_category": "fair"}},
    {"id": "cs_004_eq", "type": "CreditScore", "properties": {"score": 745, "bureau": "Equifax", "score_model": "FICO Score 8", "score_date": "2023-08-05", "score_category": "good"}},
    {"id": "cs_004_tu", "type": "CreditScore", "properties": {"score": 739, "bureau": "TransUnion", "score_model": "FICO Score 8", "score_date": "2023-08-05", "score_category": "good"}},
    {"id": "cs_005_eq", "type": "CreditScore", "properties": {"score": 762, "bureau": "Equifax", "score_model": "FICO Score 8", "score_date": "2023-08-05", "score_category": "good"}},
    {"id": "cs_005_tu", "type": "CreditScore", "properties": {"score": 755, "bureau": "TransUnion", "score_model": "FICO Score 8", "score_date": "2023-08-05", "score_category": "good"}},

    # ── Appraisals ────────────────────────────────────────────────────────────
    {"id": "ap_001_a", "type": "Appraisal", "properties": {"appraisal_date": "2021-02-20", "appraised_value": 465000, "appraiser_name": "David Miller", "appraisal_company": "Texas Appraisal Group", "appraisal_type": "full", "basis": "sales_comparison", "report_number": "TAG-2021-4521"}},
    {"id": "ap_001_b", "type": "Appraisal", "properties": {"appraisal_date": "2024-01-10", "appraised_value": 495000, "appraiser_name": "Karen White", "appraisal_company": "Texas Appraisal Group", "appraisal_type": "drive_by", "basis": "sales_comparison", "report_number": "TAG-2024-1102"}},
    {"id": "ap_002",   "type": "Appraisal", "properties": {"appraisal_date": "2022-06-30", "appraised_value": 318000, "appraiser_name": "James Peterson", "appraisal_company": "Rocky Mountain Valuations", "appraisal_type": "full", "basis": "sales_comparison", "report_number": "RMV-2022-7845"}},
    {"id": "ap_003_a", "type": "Appraisal", "properties": {"appraisal_date": "2020-10-15", "appraised_value": 695000, "appraiser_name": "Linda Nguyen", "appraisal_company": "Pacific Northwest Appraisals", "appraisal_type": "full", "basis": "sales_comparison", "report_number": "PNA-2020-3302"}},
    {"id": "ap_003_b", "type": "Appraisal", "properties": {"appraisal_date": "2023-05-22", "appraised_value": 735000, "appraiser_name": "Linda Nguyen", "appraisal_company": "Pacific Northwest Appraisals", "appraisal_type": "drive_by", "basis": "sales_comparison", "report_number": "PNA-2023-5519"}},
    {"id": "ap_004",   "type": "Appraisal", "properties": {"appraisal_date": "2019-03-10", "appraised_value": 385000, "appraiser_name": "Carlos Ruiz", "appraisal_company": "South Florida Appraisers", "appraisal_type": "full", "basis": "sales_comparison", "report_number": "SFA-2019-9012"}},
    {"id": "ap_005_a", "type": "Appraisal", "properties": {"appraisal_date": "2021-12-18", "appraised_value": 268000, "appraiser_name": "Patricia Brown", "appraisal_company": "Great Lakes Appraisals", "appraisal_type": "full", "basis": "sales_comparison", "report_number": "GLA-2021-6633"}},
    {"id": "ap_005_b", "type": "Appraisal", "properties": {"appraisal_date": "2024-03-05", "appraised_value": 272000, "appraiser_name": "Patricia Brown", "appraisal_company": "Great Lakes Appraisals", "appraisal_type": "drive_by", "basis": "sales_comparison", "report_number": "GLA-2024-2201"}},

    # ── Payment History ───────────────────────────────────────────────────────
    # Loan 001 — HELOC, all on time
    {"id": "ph_001_1", "type": "PaymentHistory", "properties": {"payment_date": "2024-01-15", "scheduled_amount": 638.54, "payment_amount": 638.54, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_001_2", "type": "PaymentHistory", "properties": {"payment_date": "2024-02-15", "scheduled_amount": 638.54, "payment_amount": 638.54, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_001_3", "type": "PaymentHistory", "properties": {"payment_date": "2024-03-15", "scheduled_amount": 638.54, "payment_amount": 638.54, "payment_status": "on_time", "days_past_due": 0}},
    # Loan 002 — HEL, all on time
    {"id": "ph_002_1", "type": "PaymentHistory", "properties": {"payment_date": "2024-01-15", "scheduled_amount": 536.28, "payment_amount": 536.28, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_002_2", "type": "PaymentHistory", "properties": {"payment_date": "2024-02-15", "scheduled_amount": 536.28, "payment_amount": 536.28, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_002_3", "type": "PaymentHistory", "properties": {"payment_date": "2024-03-15", "scheduled_amount": 536.28, "payment_amount": 536.28, "payment_status": "on_time", "days_past_due": 0}},
    # Loan 003 — HELOC, one late-30
    {"id": "ph_003_1", "type": "PaymentHistory", "properties": {"payment_date": "2024-01-20", "scheduled_amount": 1162.50, "payment_amount": 1162.50, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_003_2", "type": "PaymentHistory", "properties": {"payment_date": "2024-02-25", "scheduled_amount": 1162.50, "payment_amount": 1162.50, "payment_status": "late_30", "days_past_due": 10}},
    {"id": "ph_003_3", "type": "PaymentHistory", "properties": {"payment_date": "2024-03-20", "scheduled_amount": 1162.50, "payment_amount": 1162.50, "payment_status": "on_time", "days_past_due": 0}},
    # Loan 004 — HEL, paid off
    {"id": "ph_004_1", "type": "PaymentHistory", "properties": {"payment_date": "2024-01-15", "scheduled_amount": 492.74, "payment_amount": 50000.00, "payment_status": "paid_off", "days_past_due": 0, "note": "Final payoff payment"}},
    # Loan 005 — HEL, delinquent — 3 missed payments
    {"id": "ph_005_1", "type": "PaymentHistory", "properties": {"payment_date": "2024-01-05", "scheduled_amount": 672.44, "payment_amount": 672.44, "payment_status": "on_time", "days_past_due": 0}},
    {"id": "ph_005_2", "type": "PaymentHistory", "properties": {"payment_date": "2024-02-05", "scheduled_amount": 672.44, "payment_amount": 0, "payment_status": "missed", "days_past_due": 30}},
    {"id": "ph_005_3", "type": "PaymentHistory", "properties": {"payment_date": "2024-03-05", "scheduled_amount": 672.44, "payment_amount": 0, "payment_status": "missed", "days_past_due": 60}},
    {"id": "ph_005_4", "type": "PaymentHistory", "properties": {"payment_date": "2024-04-05", "scheduled_amount": 672.44, "payment_amount": 0, "payment_status": "missed", "days_past_due": 93}},

    # ── Risk Ratings ──────────────────────────────────────────────────────────
    {"id": "rr_001", "type": "RiskRating", "properties": {"rating": "Low", "rating_date": "2024-01-15", "risk_score": 2.1, "probability_of_default": 0.012, "loss_given_default": 0.15, "risk_factors": ["variable_rate"], "analyst_notes": "Strong borrower profile; significant equity cushion"}},
    {"id": "rr_002", "type": "RiskRating", "properties": {"rating": "Low", "rating_date": "2024-02-10", "risk_score": 1.8, "probability_of_default": 0.008, "loss_given_default": 0.12, "risk_factors": [], "analyst_notes": "Excellent credit, stable income, low LTV"}},
    {"id": "rr_003", "type": "RiskRating", "properties": {"rating": "Moderate", "rating_date": "2024-03-20", "risk_score": 3.4, "probability_of_default": 0.028, "loss_given_default": 0.18, "risk_factors": ["retired_borrower", "variable_rate", "high_balance"], "analyst_notes": "Retirement income presents some risk; one late payment in history"}},
    {"id": "rr_004", "type": "RiskRating", "properties": {"rating": "Low", "rating_date": "2019-04-01", "risk_score": 1.5, "probability_of_default": 0.005, "loss_given_default": 0.08, "risk_factors": [], "analyst_notes": "Paid off ahead of schedule; excellent performance"}},
    {"id": "rr_005", "type": "RiskRating", "properties": {"rating": "High", "rating_date": "2024-04-10", "risk_score": 7.8, "probability_of_default": 0.185, "loss_given_default": 0.35, "risk_factors": ["90_days_delinquent", "investment_property", "elevated_rate", "loss_of_income"], "analyst_notes": "Borrower reports job loss; workout options being evaluated; foreclosure referral pending"}},
]


EDGES: list[dict] = [
    # OWNS: Borrower -> Property
    {"id": "e_owns_001",    "source_id": "borrower_001", "target_id": "property_001", "relationship": "OWNS",        "properties": {"since": "2015-06-15", "ownership_type": "fee_simple"}},
    {"id": "e_owns_002",    "source_id": "borrower_002", "target_id": "property_002", "relationship": "OWNS",        "properties": {"since": "2018-03-20", "ownership_type": "fee_simple"}},
    {"id": "e_owns_003",    "source_id": "borrower_003", "target_id": "property_003", "relationship": "OWNS",        "properties": {"since": "2010-09-10", "ownership_type": "fee_simple"}},
    {"id": "e_owns_004",    "source_id": "borrower_004", "target_id": "property_004", "relationship": "OWNS",        "properties": {"since": "2016-11-05", "ownership_type": "joint_tenancy"}},
    {"id": "e_co_owns_004", "source_id": "borrower_005", "target_id": "property_004", "relationship": "CO_OWNS",     "properties": {"since": "2016-11-05", "ownership_type": "joint_tenancy"}},
    {"id": "e_owns_005",    "source_id": "borrower_001", "target_id": "property_005", "relationship": "OWNS",        "properties": {"since": "2019-02-28", "ownership_type": "fee_simple", "use": "investment"}},

    # CO_BORROWER: Borrower <-> Borrower (spouse pair)
    {"id": "e_co_borrow_04_05", "source_id": "borrower_004", "target_id": "borrower_005", "relationship": "CO_BORROWER", "properties": {"relationship_type": "spouse"}},

    # HAS_LOAN: Borrower -> Loan
    {"id": "e_loan_001",        "source_id": "borrower_001", "target_id": "loan_001", "relationship": "HAS_LOAN", "properties": {"role": "primary_borrower"}},
    {"id": "e_loan_002",        "source_id": "borrower_002", "target_id": "loan_002", "relationship": "HAS_LOAN", "properties": {"role": "primary_borrower"}},
    {"id": "e_loan_003",        "source_id": "borrower_003", "target_id": "loan_003", "relationship": "HAS_LOAN", "properties": {"role": "primary_borrower"}},
    {"id": "e_loan_004_primary","source_id": "borrower_004", "target_id": "loan_004", "relationship": "HAS_LOAN", "properties": {"role": "primary_borrower"}},
    {"id": "e_loan_004_co",     "source_id": "borrower_005", "target_id": "loan_004", "relationship": "HAS_LOAN", "properties": {"role": "co_borrower"}},
    {"id": "e_loan_005",        "source_id": "borrower_001", "target_id": "loan_005", "relationship": "HAS_LOAN", "properties": {"role": "primary_borrower"}},

    # SECURED_BY: Loan -> Property
    {"id": "e_sec_001", "source_id": "loan_001", "target_id": "property_001", "relationship": "SECURED_BY", "properties": {"lien_position": 1, "lien_type": "HELOC"}},
    {"id": "e_sec_002", "source_id": "loan_002", "target_id": "property_002", "relationship": "SECURED_BY", "properties": {"lien_position": 1, "lien_type": "HEL"}},
    {"id": "e_sec_003", "source_id": "loan_003", "target_id": "property_003", "relationship": "SECURED_BY", "properties": {"lien_position": 1, "lien_type": "HELOC"}},
    {"id": "e_sec_004", "source_id": "loan_004", "target_id": "property_004", "relationship": "SECURED_BY", "properties": {"lien_position": 1, "lien_type": "HEL"}},
    {"id": "e_sec_005", "source_id": "loan_005", "target_id": "property_005", "relationship": "SECURED_BY", "properties": {"lien_position": 1, "lien_type": "HEL"}},

    # ISSUED_BY: Loan -> Lender
    {"id": "e_iss_001", "source_id": "loan_001", "target_id": "lender_001", "relationship": "ISSUED_BY", "properties": {}},
    {"id": "e_iss_002", "source_id": "loan_002", "target_id": "lender_002", "relationship": "ISSUED_BY", "properties": {}},
    {"id": "e_iss_003", "source_id": "loan_003", "target_id": "lender_001", "relationship": "ISSUED_BY", "properties": {}},
    {"id": "e_iss_004", "source_id": "loan_004", "target_id": "lender_003", "relationship": "ISSUED_BY", "properties": {}},
    {"id": "e_iss_005", "source_id": "loan_005", "target_id": "lender_001", "relationship": "ISSUED_BY", "properties": {}},

    # HAS_CREDIT_SCORE: Borrower -> CreditScore
    {"id": "e_cs_001_eq", "source_id": "borrower_001", "target_id": "cs_001_eq", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_001_tu", "source_id": "borrower_001", "target_id": "cs_001_tu", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_002_eq", "source_id": "borrower_002", "target_id": "cs_002_eq", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_002_tu", "source_id": "borrower_002", "target_id": "cs_002_tu", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_003_eq", "source_id": "borrower_003", "target_id": "cs_003_eq", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_003_tu", "source_id": "borrower_003", "target_id": "cs_003_tu", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_004_eq", "source_id": "borrower_004", "target_id": "cs_004_eq", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_004_tu", "source_id": "borrower_004", "target_id": "cs_004_tu", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_005_eq", "source_id": "borrower_005", "target_id": "cs_005_eq", "relationship": "HAS_CREDIT_SCORE", "properties": {}},
    {"id": "e_cs_005_tu", "source_id": "borrower_005", "target_id": "cs_005_tu", "relationship": "HAS_CREDIT_SCORE", "properties": {}},

    # HAS_APPRAISAL: Property -> Appraisal
    {"id": "e_ap_001_a", "source_id": "property_001", "target_id": "ap_001_a", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "original"}},
    {"id": "e_ap_001_b", "source_id": "property_001", "target_id": "ap_001_b", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "renewal"}},
    {"id": "e_ap_002",   "source_id": "property_002", "target_id": "ap_002",   "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "original"}},
    {"id": "e_ap_003_a", "source_id": "property_003", "target_id": "ap_003_a", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "original"}},
    {"id": "e_ap_003_b", "source_id": "property_003", "target_id": "ap_003_b", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "renewal"}},
    {"id": "e_ap_004",   "source_id": "property_004", "target_id": "ap_004",   "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "original"}},
    {"id": "e_ap_005_a", "source_id": "property_005", "target_id": "ap_005_a", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "original"}},
    {"id": "e_ap_005_b", "source_id": "property_005", "target_id": "ap_005_b", "relationship": "HAS_APPRAISAL", "properties": {"appraisal_order": "renewal"}},

    # HAS_PAYMENT: Loan -> PaymentHistory
    {"id": "e_ph_001_1", "source_id": "loan_001", "target_id": "ph_001_1", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_001_2", "source_id": "loan_001", "target_id": "ph_001_2", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_001_3", "source_id": "loan_001", "target_id": "ph_001_3", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_002_1", "source_id": "loan_002", "target_id": "ph_002_1", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_002_2", "source_id": "loan_002", "target_id": "ph_002_2", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_002_3", "source_id": "loan_002", "target_id": "ph_002_3", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_003_1", "source_id": "loan_003", "target_id": "ph_003_1", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_003_2", "source_id": "loan_003", "target_id": "ph_003_2", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_003_3", "source_id": "loan_003", "target_id": "ph_003_3", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_004_1", "source_id": "loan_004", "target_id": "ph_004_1", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_005_1", "source_id": "loan_005", "target_id": "ph_005_1", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_005_2", "source_id": "loan_005", "target_id": "ph_005_2", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_005_3", "source_id": "loan_005", "target_id": "ph_005_3", "relationship": "HAS_PAYMENT", "properties": {}},
    {"id": "e_ph_005_4", "source_id": "loan_005", "target_id": "ph_005_4", "relationship": "HAS_PAYMENT", "properties": {}},

    # HAS_RISK_RATING: Loan -> RiskRating
    {"id": "e_rr_001", "source_id": "loan_001", "target_id": "rr_001", "relationship": "HAS_RISK_RATING", "properties": {}},
    {"id": "e_rr_002", "source_id": "loan_002", "target_id": "rr_002", "relationship": "HAS_RISK_RATING", "properties": {}},
    {"id": "e_rr_003", "source_id": "loan_003", "target_id": "rr_003", "relationship": "HAS_RISK_RATING", "properties": {}},
    {"id": "e_rr_004", "source_id": "loan_004", "target_id": "rr_004", "relationship": "HAS_RISK_RATING", "properties": {}},
    {"id": "e_rr_005", "source_id": "loan_005", "target_id": "rr_005", "relationship": "HAS_RISK_RATING", "properties": {}},
]


def seed_database() -> None:
    if node_exists("borrower_001"):
        return  # already seeded
    for n in NODES:
        insert_node(n["id"], n["type"], n["properties"])
    for e in EDGES:
        insert_edge(e["id"], e["source_id"], e["target_id"], e["relationship"], e.get("properties"))
    print(f"Seeded {len(NODES)} nodes and {len(EDGES)} edges.")
