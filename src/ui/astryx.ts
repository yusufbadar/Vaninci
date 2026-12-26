/**
 * The only file that imports Astryx components. They arrive late, when someone reaches for a dialog,
 * so never import this from the first screen. After adding one: npm run theme
 */
import './astryx.gen.css'
export { Button } from '@astryxdesign/core/Button'
export { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
export { TextInput } from '@astryxdesign/core/TextInput'
