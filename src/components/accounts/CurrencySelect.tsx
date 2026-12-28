import { accountCurrency, type AccountCurrency } from '@/lib/account-currency'
import { t } from '@/i18n'

export default function CurrencySelect({
  value,
  onChange,
  className,
}: {
  value: AccountCurrency
  onChange: (currency: AccountCurrency) => void
  className: string
}) {
  return (
    <select
      aria-label={t('accounts.currency')}
      className={className}
      value={value}
      onChange={(e) => onChange(accountCurrency.parse(e.target.value))}
    >
      <option value="USD">USD · US dollar</option>
      <option value="AUD">AUD · Australian dollar</option>
    </select>
  )
}
