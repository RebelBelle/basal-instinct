// Changes marked on the glucose chart: cartridge and infusion site fills, new
// sensors and pump settings.
export const PUMP_CHANGE = Object.freeze({
  kinds: Object.freeze({
    cartridge: Object.freeze({ label: 'Cartridge Change', icon: 'Syringe' }),
    site: Object.freeze({ label: 'Infusion Site Change', icon: 'Syringe' }),
    sensor: Object.freeze({ label: 'Sensor Change', icon: 'Radio' }),
    settings: Object.freeze({ label: 'Settings Change', icon: 'Settings' }),
  }),
  sensorStartEventType: 'Sensor Start',
  // Fills, or sensor starts, closer together than this are one change
  groupMinutes: 30,
  // A change further than this from any reading gets its own chart point
  snapMinutes: 3,
  // A profile switch can change many times of day; the rest are counted
  maxDetails: 4,
  // Targets are left out, as on the Settings page
  schedules: Object.freeze(['basal', 'carbRatio', 'correctionFactor']),
  profileLabel: 'Profile',
  more: (count) => `${count} more`,
});
