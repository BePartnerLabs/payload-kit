import { defineSeasons } from '@be-partner-labs/payload-seasons'

export const seasons = defineSeasons({
  keys: {
    valentines: { en: "Valentine's Day", es: 'San Valentín' },
    christmas: { en: 'Christmas', es: 'Navidad' },
  },
  timeZone: 'America/Santiago',
  initial: [
    { key: 'valentines', from: '2027-02-01', to: '2027-02-14', text: 'Free shipping' },
    { key: 'christmas', from: '2027-12-01', to: '2027-12-25', active: false },
  ],
})
