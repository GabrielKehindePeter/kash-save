/** Banks offered as suggestions in bank-name fields. Users can still type any other bank. */
export const BANKS = [
  "Access Bank", "Citibank", "Ecobank", "Fidelity Bank", "First Bank", "FCMB", "Globus Bank",
  "GTBank", "Heritage Bank", "Jaiz Bank", "Keystone Bank", "Kuda", "Moniepoint", "OPay",
  "PalmPay", "Polaris Bank", "Providus Bank", "Stanbic IBTC", "Standard Chartered", "Sterling Bank",
  "SunTrust Bank", "Titan Trust Bank", "Union Bank", "UBA", "Unity Bank", "Wema Bank", "Zenith Bank",
];

export type BankAccount = { bank_name: string; account_number: string; account_name: string };

export const isValidAccountNumber = (n: string | null | undefined) => /^\d{10}$/.test(n ?? "");

/** "GTBank •••• 6789" */
export const maskAccount = (a: Pick<BankAccount, "bank_name" | "account_number">) =>
  `${a.bank_name} •••• ${a.account_number.slice(-4)}`;
