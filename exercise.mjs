import {createTracker} from './routines.mjs'

const suggestions={
  'Walking':['Daily walk','Short walk','Long walk','Brisk walk','Bushwalk','Hiking'],
  'Running':['5 km run','Parkrun','Short run','Long run','Interval running','Trail running','Jogging'],
  'Strength and resistance':['Strength training','Gym session','Bodyweight exercises','Upper-body strength training','Lower-body strength training','Resistance band exercises','Core exercises'],
  'Swimming and water activities':['Swim','Lap swimming','Recreational swimming','Aqua aerobics'],
  'Mobility and mindful movement':['Yoga','Pilates','Stretching','Mobility exercises','Gentle movement','Physiotherapy exercises','Tai chi'],
  'Cycling':['Bike ride','Stationary cycling','Mountain biking','Cycling to work'],
  'Recreation and sport':['Tennis','Basketball','Soccer','Dancing','Group fitness class','Rock climbing','Other recreational sport']
}

// Retain the original Exercise API for existing callers.
export const {key,kinds,scheduled,target,progress,definition,plan,rows,match,hasPlan,visible,records,
    enable,refresh,rollover,editDefinition,savePlan,setTarget,move,find,remove,record,validate}=createTracker('exercise',suggestions)
