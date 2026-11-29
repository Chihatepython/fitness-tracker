<script setup lang="ts">
import { EXERCISE_NAMES, type TrainingSet } from '@/database'
import { formatWeight } from '@/domain/trainingStats'

defineProps<{
  trainingSet: TrainingSet
  groupNumber: number
  isDeleting: boolean
  error: string
}>()

const emit = defineEmits<{
  cancel: []
  confirm: []
}>()
</script>

<template>
  <div class="delete-confirmation">
    <header>
      <h2 id="delete-set-title">删除第 {{ groupNumber }} 组？</h2>
    </header>

    <div class="delete-record-summary">
      <strong>{{ EXERCISE_NAMES[trainingSet.exerciseId] }}</strong>
      <span>
        <template v-if="trainingSet.bodyWeightKg !== undefined">
          自重 {{ formatWeight(trainingSet.bodyWeightKg) }} kg · 负重
        </template>
        {{ formatWeight(trainingSet.weightKg) }} kg × {{ trainingSet.reps }} · RIR {{ trainingSet.rir }}
      </span>
    </div>

    <p v-if="error" class="delete-error" role="alert">{{ error }}</p>

    <footer class="delete-actions">
      <button type="button" :disabled="isDeleting" @click="emit('cancel')">取消</button>
      <button
        class="confirm-delete-button"
        type="button"
        :disabled="isDeleting"
        @click="emit('confirm')"
      >
        {{ isDeleting ? '删除中…' : '确认删除' }}
      </button>
    </footer>
  </div>
</template>

<style scoped>
.delete-confirmation {
  padding: 24px;
}

.delete-confirmation h2 {
  margin-bottom: 0;
  font-size: var(--text-display);
  letter-spacing: -0.03em;
}

.delete-record-summary {
  display: grid;
  gap: 4px;
  margin-top: 20px;
  padding: 16px;
  border: 1px solid #e0e5dc;
  border-radius: var(--radius-card);
  background: #fff;
}

.delete-record-summary strong {
  font-size: var(--text-body);
}

.delete-record-summary span {
  color: #617067;
  font-size: var(--text-body);
  font-variant-numeric: tabular-nums;
}

.delete-error {
  margin: 14px 0 0;
  color: #a52d2d;
  font-size: var(--text-body);
}

.delete-actions {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 10px;
  margin-top: 22px;
}

.delete-actions button {
  min-height: 46px;
  border: 1px solid #d5ddd1;
  border-radius: var(--radius-control);
  background: #fff;
  color: #536158;
  font-weight: 800;
  cursor: pointer;
}

.delete-actions button:disabled {
  cursor: wait;
  opacity: 0.65;
}

.delete-actions .confirm-delete-button {
  border-color: #a83232;
  background: #a83232;
  color: #fff;
}

@media (max-width: 390px) {
  .delete-record-summary {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }
}
</style>
