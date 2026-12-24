export function openModalDialog(dialog: HTMLDialogElement | null | undefined) {
  if (!dialog || dialog.open) return
  if (typeof dialog.showModal === 'function') {
    dialog.showModal()
    return
  }
  dialog.setAttribute('open', '')
}

export function closeModalDialog(dialog: HTMLDialogElement | null | undefined) {
  if (!dialog || !dialog.open) return
  if (typeof dialog.close === 'function') {
    dialog.close()
    return
  }
  dialog.removeAttribute('open')
}
