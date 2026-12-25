export interface ImeInput {
  data?: string | null
  inputType?: string
  isComposing?: boolean
}

const ACCENTED = /\p{M}|đ/iu

export function isImeInput({ data, inputType, isComposing }: ImeInput): boolean {
  if (isComposing || inputType === 'insertCompositionText') return true
  return !!data && ACCENTED.test(data.normalize('NFD'))
}
