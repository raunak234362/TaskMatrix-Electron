import { useState } from 'react'
import platform from '../platform'

function Versions() {
  const [versions] = useState(() => platform.getVersions())

  return (
    <ul className="versions">
      <li className="electron-version">Electron v{versions.electron}</li>
      <li className="chrome-version">Chromium v{versions.chrome}</li>
      <li className="node-version">Node v{versions.node}</li>
    </ul>
  )
}

export default Versions
