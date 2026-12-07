import { EXERCISES, type ExerciseId } from '@/database'
import { MUSCLE_GROUPS, type MuscleRegion } from '@/domain/trainingStats'

export const LIBRARY_PARTS = ['全部', '肩', '胸', '背', '手臂', '腿'] as const
export const ARM_REGIONS = ['全部', '屈肘', '伸肘', '前臂'] as const
export const EQUIPMENT_FILTERS = ['全部', '固定器械', '绳索', '杠铃', '哑铃', '自重'] as const

export type LibraryPart = (typeof LIBRARY_PARTS)[number]
export type ArmRegion = (typeof ARM_REGIONS)[number]
export type EquipmentFilter = (typeof EQUIPMENT_FILTERS)[number]

const EQUIPMENT_BY_EXERCISE: Record<ExerciseId, Exclude<EquipmentFilter, '全部'>> = {
  dumbbellShoulderPress: '哑铃',
  cableLateralRaise: '绳索',
  cableLateralRaisePartial: '绳索',
  cableYRaise: '绳索',
  reversePecDeck: '固定器械',
  singleArmCableReverseFly: '绳索',
  ropeFacePull: '绳索',
  barbellBenchPress: '杠铃',
  inclineBarbellBenchPress: '杠铃',
  pecDeckFly: '固定器械',
  dumbbellBenchPress: '哑铃',
  inclineDumbbellBenchPress: '哑铃',
  seatedMachineChestPress: '固定器械',
  barbellRow: '杠铃',
  overhandLongBarLatPulldown: '绳索',
  neutralGripVBarLatPulldown: '绳索',
  wideGripSeatedCableRow: '绳索',
  neutralGripVBarSeatedCableRow: '绳索',
  wideOverhandMachineSeatedRow: '固定器械',
  neutralGripMachineSeatedRow: '固定器械',
  dumbbellPreacherCurl: '哑铃',
  inclineDumbbellCurl: '哑铃',
  dumbbellHammerCurl: '哑铃',
  cableEzBarReverseCurl: '绳索',
  cableEzBarCurl: '绳索',
  ropeTricepsPushdown: '绳索',
  straightBarTricepsPushdown: '绳索',
  ropeOverheadTricepsExtension: '绳索',
  barbellBackSquat: '杠铃',
  smithMachineSquatStandard: '固定器械',
  dumbbellSquat: '哑铃',
  quadDominantBulgarianSplitSquat: '自重',
  gluteDominantBulgarianSplitSquat: '自重',
  romanianDeadlift: '杠铃',
  seatedLegExtension: '固定器械',
  seatedLegCurl: '固定器械',
  machineHipThrust: '固定器械',
  gluteFocusedReverseHackSquat: '固定器械',
  seatedHipAbductionUpright: '固定器械',
  seatedHipAbductionForwardLean: '固定器械',
  seatedHipAdduction: '固定器械',
}

const regionByMuscle = new Map<string, MuscleRegion>()
for (const { region, muscles } of MUSCLE_GROUPS) {
  for (const muscle of muscles) regionByMuscle.set(muscle, region)
}

const library = EXERCISES.map(({ id, name, bodyPart, muscleWeights }) => {
  const weights = Object.entries(muscleWeights).sort((left, right) => right[1] - left[1])
  const majorWeights = weights.filter(([, weight]) => weight === 1 || weight === 0.5)
  return {
    id,
    name,
    bodyPart,
    equipment: EQUIPMENT_BY_EXERCISE[id],
    majorWeights,
    minorWeights: weights.filter(([, weight]) => weight < 0.5),
    majorRegions: new Set(majorWeights.map(([muscle]) => regionByMuscle.get(muscle))),
  }
})

export function filterExerciseLibrary(
  part: LibraryPart,
  armRegion: ArmRegion,
  equipment: EquipmentFilter,
) {
  return library.filter(
    (exercise) =>
      (part === '全部' || exercise.bodyPart === part) &&
      (part !== '手臂' || armRegion === '全部' || exercise.majorRegions.has(armRegion)) &&
      (equipment === '全部' || exercise.equipment === equipment),
  )
}
