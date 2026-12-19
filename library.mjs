// Frequency codes are D (daily), Nx (weekly target), or Nd/Nw/Nm (interval).
const list = `#Food preparation and shopping
Make breakfast|D|15
Make lunch|D|15
Make dinner|D|35
Prepare snacks|D|10
Plan meals|1w|20
Write shopping list|1w|10
Shop for groceries|1w|45
Visit the fresh food market|1w|50
Order groceries online|1w|20
Put groceries away|1w|10
Batch cook|1w|60
Prepare freezer meals|2w|60
Prepare packed lunches|5x|15
Check pantry supplies|1w|10
Check fridge contents|1w|5
Defrost food for upcoming meals|3x|5
Refill drinking water bottles|D|5
#Kitchen and dishes
Load dishwasher|D|10
Run dishwasher|D|2
Unload dishwasher|D|5
Wash dishes by hand|D|15
Dry dishes|D|10
Put dishes away|D|5
Wipe kitchen benches|D|5
Clean kitchen sink|3x|5
Clean stovetop|2x|10
Clean kitchen splashback|1w|10
Wipe dining table|D|5
Clean microwave|2w|10
Clean oven|3m|45
Clean rangehood|2m|20
Clean fridge|1m|25
Clean freezer|3m|30
Clean dishwasher filter|2w|5
Replace kitchen cloths|3x|2
Wash tea towels|1w|10
Clean kitchen cupboards|3m|45
Clean rubbish bin|2w|10
#Indoor cleaning
Vacuum floors|1w|25
Mop floors|1w|20
Sweep floors|3x|10
Dust surfaces|1w|15
Tidy living areas|D|10
Tidy bedrooms|1w|15
Tidy dining area|D|5
Clean mirrors|2w|10
Clean windows|6w|45
Clean window tracks|3m|30
Clean skirting boards|2m|25
Remove cobwebs|1m|15
Clean door handles|2w|5
Clean light switches|2w|5
Wipe furniture|2w|15
Vacuum furniture|2w|15
Clean rugs|3m|30
Clean entryway|1w|10
Clean inside doors|3m|20
Clean blinds|3m|30
#Bathroom and toilet
Clean toilet|1w|10
Clean shower|1w|15
Clean bath|1w|15
Clean bathroom basin|1w|5
Clean bathroom mirror|1w|5
Clean bathroom floor|1w|10
Wipe bathroom surfaces|2x|5
Replace hand towels|2x|2
Replace bath towels|1w|5
Wash bath mats|2w|10
Refill soap|1m|5
Restock toilet paper|1w|5
Clear shower drain|2w|5
Empty bathroom bin|1w|5
#Laundry and clothing
Sort dirty clothes|3x|5
Put a load of washing on|3x|10
Hang washing on the clothesline|3x|10
Put washing in the dryer|3x|5
Bring dry washing inside|3x|5
Fold clothes|3x|15
Hang dry clothes in wardrobes|3x|10
Put clothes away|3x|10
Wash towels|1w|10
Wash tea towels|1w|10
Wash delicate clothing|2w|10
Wash reusable cleaning cloths|1w|10
Clean washing machine|1m|15
Clean dryer lint filter|3x|2
#Bedrooms and bedding
Make the bed|D|3
Change bed sheets|1w|15
Wash bed sheets|1w|10
Hang or dry bed sheets|1w|10
Fold and store bed linen|1w|10
Change pillowcases|1w|5
Wash pillowcases|1w|5
Wash mattress protector|1m|10
Rotate mattress|3m|10
Wash blankets|3m|15
Air bedding|1w|10
Tidy bedside tables|1w|5
#Garden and outdoor areas
Water indoor plants|1w|10
Water outdoor plants|3x|15
Water vegetable garden|D|10
Mow lawn|2w|40
Whipper-snip edges|2w|20
Weed garden|1w|30
Sweep veranda|1w|10
Leaf blow outdoor areas|2w|15
Clear leaves from entrance|1w|5
Clean outdoor furniture|1m|20
Sweep pathways|2w|15
Pick up fallen branches|2w|10
Check garden plants|1w|10
Prune plants|2m|30
Harvest vegetables|2x|10
Clear standing water|1w|5
Clean outdoor mats|2w|10
Tidy outdoor areas|1w|15
#Rubbish and recycling
Empty household rubbish bins|2x|5
Put rubbish into outdoor bin|3x|5
Put recycling into outdoor recycling bin|3x|5
Put general waste bin out for collection|1w|5
Put recycling bin out for collection|2w|5
Put green waste bin out for collection|2w|5
Bring council bins back in|1w|5
Clean indoor bins|2w|10
Clean outdoor bins|1m|20
Return refundable bottles and cans|1m|20
Replace bin liners|2x|3
#Compost and worm farm
Empty kitchen compost container|3x|5
Put food scraps into compost|D|3
Feed worms|2x|5
Water worm farm|1w|5
Check worm farm moisture|1w|5
Add bedding to worm farm|1m|10
Collect worm liquid where appropriate|1m|10
Turn compost|2w|15
Add dry material to compost|1w|5
Clean kitchen compost container|1w|5
#Baby-related household chores
Wash baby clothes|3x|10
Hang or dry baby clothes|3x|10
Fold baby clothes|3x|10
Put baby clothes away|3x|5
Wash reusable nappies, if applicable|4x|15
Dry reusable nappies|4x|10
Prepare reusable nappies|4x|15
Empty nappy bin|D|5
Restock change table|D|5
Restock nappies|2x|5
Restock wipes|1w|5
Wash muslin wraps|2x|10
Wash baby towels|1w|10
Change bassinet sheets|1w|5
Wash bassinet sheets|1w|10`

export function catalogue(today){
  const chores = []
  let category
  for(const line of list.split('\n')){
    if(line.startsWith('#')) { category=line.slice(1); continue }
    const [name,code,min]=line.split('|')
    const kind=code==='D'?'daily':code.endsWith('x')?'weekly':'interval'
    const unit=({m:'month',w:'week',d:'day'})[code.slice(-1)]||'week'
    chores.push({id:'c'+chores.length,name,category,kind,unit,n:parseInt(code)||1,
      minutes:+min,owner:'pool',status:'inactive',due:today,created:today,notes:'',description:''})
  }
  return chores
}
export const categories=[...new Set(catalogue('').map(c=>c.category))]

