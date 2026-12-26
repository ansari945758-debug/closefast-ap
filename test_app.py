import subprocess
import sys
import unittest
from datetime import date

from app import Invoice, Status, approve, route_for_approval, validate


def make_invoice(**overrides):
    data = {
        "vendor": "Acme Supplies",
        "invoice_number": "INV-1001",
        "amount": 1250.00,
        "due_date": date(2026, 1, 15),
    }
    data.update(overrides)
    return Invoice(**data)


class TestCloseFastAP(unittest.TestCase):
    def test_valid_invoice_reaches_pending_approval(self):
        invoice = validate(make_invoice(), [])
        self.assertEqual(invoice.status, Status.PENDING_APPROVAL)
        self.assertEqual(invoice.issues, [])

    def test_missing_field_invoice_needs_review(self):
        invoice = validate(make_invoice(vendor=""), [])
        self.assertEqual(invoice.status, Status.NEEDS_REVIEW)
        self.assertIn("Missing vendor", invoice.issues)

    def test_duplicate_invoice_is_detected(self):
        existing = [make_invoice()]
        invoice = validate(make_invoice(), existing)
        self.assertEqual(invoice.status, Status.NEEDS_REVIEW)
        self.assertIn("Possible duplicate invoice", invoice.issues)

    def test_amount_under_5000_routes_to_finance_manager(self):
        invoice = route_for_approval(validate(make_invoice(amount=4999.99), []))
        self.assertEqual(invoice.status, Status.PENDING_APPROVAL)
        self.assertEqual(invoice.approver, "finance-manager")

    def test_amount_5000_or_more_routes_to_controller(self):
        invoice = route_for_approval(validate(make_invoice(amount=5000.00), []))
        self.assertEqual(invoice.status, Status.PENDING_APPROVAL)
        self.assertEqual(invoice.approver, "controller")

    def test_approve_sets_status_approved(self):
        invoice = route_for_approval(validate(make_invoice(), []))
        approved = approve(invoice)
        self.assertIs(approved, invoice)
        self.assertEqual(invoice.status, Status.APPROVED)

    def test_demo_main_runs_without_error(self):
        result = subprocess.run(
            [sys.executable, "app.py"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Status.APPROVED", result.stdout)
        self.assertIn("finance-manager", result.stdout)


if __name__ == "__main__":
    unittest.main()
