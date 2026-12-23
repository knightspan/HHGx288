export const rupees = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
export const toPaise = (rupeesValue: string | number) => Math.round(Number(rupeesValue) * 100);
