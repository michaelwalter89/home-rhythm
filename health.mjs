import {createTracker} from './routines.mjs'

// Names only. No plans, frequencies, doses or targets are added to a household.
export default createTracker('health',{
  'Supplements':['Vitamin C','Vitamin D','Magnesium','Iron','Multivitamin','Daily supplements'],
  'Movement and rehabilitation':['Pelvic floor exercises','Physiotherapy exercises','Rehabilitation exercises','Stretching'],
  'Mindful moments':['Meditation','Breathing exercises','Mindfulness','Journalling'],
  'Personal care':['Flossing','Interdental brushing','Saline nasal rinse','Skincare','Evening wind-down'],
  'Monitoring':['Blood pressure monitoring']
})
