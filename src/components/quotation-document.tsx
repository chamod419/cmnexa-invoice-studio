import Image from "next/image";
import {
  calculateQuote,
  formatAmount,
  formatDate,
  formatPrice,
} from "@/lib/quotation";
import {
  calculateDeposit,
  resolveTemplate,
  type Contact,
  type StudioQuote,
} from "@/lib/quotation-studio";

function Party({ label, name, contact }: {
  label: string;
  name: string;
  contact: Contact;
}) {
  return (
    <div className="quote-party">
      <span>{label}</span>
      <strong>{name}</strong>
      {contact.address.trim() && <p className="preserve-lines">{contact.address}</p>}
      {contact.email.trim() && <p>{contact.email}</p>}
      {contact.phone.trim() && <p>{contact.phone}</p>}
      {contact.taxId.trim() && <p>Tax ID {contact.taxId}</p>}
    </div>
  );
}

export function QuotationDocument({ quote, logo }: {
  quote: StudioQuote;
  logo: string | null;
}) {
  const { details } = quote;
  const template = resolveTemplate(quote.templateId);
  const totals = calculateQuote(quote);
  const deposit = calculateDeposit(totals.total, details.deposit);

  const textSections = [
    ["Delivery", details.delivery],
    ["Payment instructions", details.payment],
    ["Terms and conditions", quote.notes],
  ];

  return (
    <article className={`document styled-quote layout-${template.layout} theme-${template.theme}`}>
      <div className="quote-top">
        <div className="quote-brand">
          {logo && (
            <Image
              className="document-logo"
              src={logo}
              alt=""
              width={112}
              height={52}
              unoptimized
            />
          )}
          <Party
            label="Prepared by"
            name={quote.businessName.trim() || "Your business name"}
            contact={details.business}
          />
        </div>

        <div className="quote-title">
          <span>Draft</span>
          <h3>Quotation</h3>
          {quote.title.trim() && <p>{quote.title}</p>}
        </div>

        <div className="quote-client">
          <Party
            label="Prepared for"
            name={quote.customerName.trim() || "Customer name"}
            contact={details.customer}
          />
        </div>

        <dl className="quote-meta">
          <div><dt>Quote number</dt><dd>{details.number.trim() || "—"}</dd></div>
          <div><dt>Issue date</dt><dd>{formatDate(quote.issueDate)}</dd></div>
          <div><dt>Valid until</dt><dd>{formatDate(quote.validUntil)}</dd></div>
          {details.reference.trim() && (
            <div><dt>Reference</dt><dd>{details.reference}</dd></div>
          )}
        </dl>
      </div>

      {details.scope.trim() && (
        <section className="quote-copy">
          <h4>Scope of work</h4>
          <p>{details.scope}</p>
        </section>
      )}

      <table className="document-items">
        <thead>
          <tr>
            <th scope="col">Description</th>
            <th scope="col">Qty</th>
            <th scope="col">Unit price</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {quote.items.map((item, index) => {
            const amount = totals.lines[index];

            return (
              <tr key={item.id}>
                <td>
                    {item.description.trim() || "Item description"}

                    {item.reference.trim() && (
                        <span className="quote-unit">
                        {item.referenceLabel || "Item reference"} {item.reference}
                        </span>
                    )}

                    {item.unit.trim() && <span className="quote-unit">{item.unit}</span>}
                    </td>
                <td>{item.quantity || "—"}</td>
                <td>{formatPrice(item.price)}</td>
                <td>{amount === null ? "—" : formatAmount(amount)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <dl className="totals">
        <div><dt>Subtotal</dt><dd>{formatAmount(totals.subtotal)}</dd></div>

        {totals.discount > BigInt(0) && (
          <div><dt>Discount</dt><dd>−{formatAmount(totals.discount)}</dd></div>
        )}

        {totals.tax > BigInt(0) && (
          <div><dt>Tax</dt><dd>{formatAmount(totals.tax)}</dd></div>
        )}

        <div className="grand-total">
          <dt>Total</dt>
          <dd>{totals.complete ? `${quote.currency} ${formatAmount(totals.total)}` : "—"}</dd>
        </div>

        {totals.complete && deposit && deposit.amount > BigInt(0) && (
          <>
            <div><dt>Deposit on acceptance</dt><dd>{formatAmount(deposit.amount)}</dd></div>
            <div><dt>Balance after deposit</dt><dd>{formatAmount(deposit.balance)}</dd></div>
          </>
        )}
      </dl>

      {textSections.filter(([, text]) => text.trim()).map(([title, text]) => (
        <section className="quote-copy" key={title}>
          <h4>{title}</h4>
          <p>{text}</p>
        </section>
      ))}

      {details.showAcceptance && (
        <section className="quote-acceptance" aria-label="Acceptance">
          <div>Accepted by</div>
          <div>Signature</div>
          <div>Date</div>
        </section>
      )}
    </article>
  );
}