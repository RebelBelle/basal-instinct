const demoModules = import.meta.glob('./components/*.demo.jsx', { eager: true })

function nameFromPath(path) {
  return path.split('/').at(-1).replace('.demo.jsx', '')
}

export const demos = Object.entries(demoModules)
  .map(([path, module]) => {
    const fallbackName = nameFromPath(path)
    const name = module.name ?? fallbackName

    return {
      Demo: module.default,
      id: fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
    }
  })
  .sort((first, second) => first.name.localeCompare(second.name))
