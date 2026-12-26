# CloseFast AP - invoice workflow core
# MVP core: invoice model, validation, duplicate detection, approval routing.
# AI extraction and accounting sync (QuickBooks/Xero) plug in around this core.
from dataclasses import dataclass, field
from datetime import date
from enum import Enum


class Status(Enum):
    CAPTURED = 'captured'
    NEEDS_REVIEW = 'needs_review'
    PENDING_APPROVAL = 'pending_approval'
    APPROVED = 'approved'
    REJECTED = 'rejected'
    SYNCED = 'synced'


@dataclass
class Invoice:
    vendor: str
    invoice_number: str
    amount: float
    due_date: date
    currency: str = 'USD'
    status: Status = Status.CAPTURED
    approver: str = ''
    issues: list = field(default_factory=list)

    def fingerprint(self):
        return (self.vendor.strip().lower(), self.invoice_number.strip().lower(), round(self.amount, 2))


def validate(invoice, existing):
    invoice.issues = []
    if not invoice.vendor.strip():
        invoice.issues.append('Missing vendor')
    if not invoice.invoice_number.strip():
        invoice.issues.append('Missing invoice number')
    if invoice.amount <= 0:
        invoice.issues.append('Amount must be greater than zero')
    if any(other.fingerprint() == invoice.fingerprint() for other in existing):
        invoice.issues.append('Possible duplicate invoice')
    invoice.status = Status.NEEDS_REVIEW if invoice.issues else Status.PENDING_APPROVAL
    return invoice


def route_for_approval(invoice):
    if invoice.status == Status.PENDING_APPROVAL:
        invoice.approver = 'controller' if invoice.amount >= 5000 else 'finance-manager'
    return invoice


def approve(invoice):
    if invoice.status == Status.PENDING_APPROVAL and not invoice.issues:
        invoice.status = Status.APPROVED
    return invoice


if __name__ == '__main__':
    demo = Invoice(vendor='Acme Supplies', invoice_number='INV-1001', amount=1250.00, due_date=date(2027, 1, 15))
    validate(demo, existing=[])
    route_for_approval(demo)
    approve(demo)
    print(demo)
