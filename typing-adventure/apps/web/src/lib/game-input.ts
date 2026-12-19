export interface SpaceCaptureInput {
  key: string
  panelOpen: boolean
  navOpen: boolean
  isFinished: boolean
  targetInSideNav: boolean
}

function canCapture({ panelOpen, navOpen, isFinished, targetInSideNav }: SpaceCaptureInput) {
  return !(panelOpen || navOpen || isFinished || targetInSideNav)
}

export function shouldCaptureSpace(input: SpaceCaptureInput): boolean {
  return input.key === ' ' && canCapture(input)
}

export function shouldCaptureBackspace(input: SpaceCaptureInput): boolean {
  return input.key === 'Backspace' && canCapture(input)
}
