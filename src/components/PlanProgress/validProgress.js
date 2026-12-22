const text = value => typeof value === 'string' && value.trim().length > 0
const time = value => text(value) && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value)

// sort 是排序权重，允许不连续。复制数组，避免重排宿主的响应对象。
export function ordered(nodes) {
  return [...nodes].sort((a, b) => a.sort - b.sort)
}

function validNodes(nodes, template = false) {
  if (!Array.isArray(nodes) || !nodes.length) return false
  const codes = new Set()
  const weights = new Set()
  for (const n of nodes) {
    if (!text(n?.nodeCode) || !text(n.nodeName) ||
        !Number.isSafeInteger(n.sort) || n.sort < 1 ||
        codes.has(n.nodeCode) || weights.has(n.sort)) return false
    codes.add(n.nodeCode)
    weights.add(n.sort)
    if (template) continue
    if (n.status === 'PENDING') {
      if (n.executeTime !== null) return false
    } else if (!['RUNNING', 'COMPLETED'].includes(n.status) || !time(n.executeTime)) {
      return false
    }
  }
  return true
}

// path 是服务端指定的有向链，与节点数组物理顺序和 sort 无关。
export function branchPath(flow, nodes = flow.nodes) {
  const byCode = new Map(nodes.map(n => [n.nodeCode, n]))
  return flow.path.map(code => byCode.get(code))
}

function validPath(path, current, next, returnNode) {
  const index = path.findIndex(n => n.nodeCode === current)
  return index >= 0 && (next === null || (path[index + 1]?.nodeCode ?? returnNode) === next) &&
    path.every((n, i) => n.status === (i < index ? 'COMPLETED' : i === index ? 'RUNNING' : 'PENDING'))
}
const finished = nodes => nodes.every(n => n.status === 'COMPLETED')

function validBranch(flow, mainCodes, p) {
  if (!text(flow?.branchCode) || !text(flow.branchName) ||
      !mainCodes.has(flow.fromNode) || !mainCodes.has(flow.returnNode) ||
      typeof flow.allowRepeat !== 'boolean' || !validNodes(flow.nodes, true) ||
      !Array.isArray(flow.path) || flow.path.length !== flow.nodes.length ||
      new Set(flow.path).size !== flow.path.length ||
      !Array.isArray(flow.rounds) || (!flow.allowRepeat && flow.rounds.length > 1) ||
      (flow.hints?.policy !== undefined && typeof flow.hints.policy !== 'string') ||
      !['enter', 'exit', 'empty', 'running', 'returned'].every(k =>
        typeof flow.hints?.[k] === 'string')) return false

  const template = new Map(flow.nodes.map(n => [n.nodeCode, n]))
  if (flow.path.some(code => !template.has(code) || mainCodes.has(code))) return false
  const active = flow.branchCode === p.currentBranch
  if (active && (!flow.rounds.length || p.currentRound !== flow.rounds.length)) return false
  const seen = new Set()
  for (const r of flow.rounds) {
    if (!Number.isInteger(r?.roundNo) || r.roundNo < 1 || r.roundNo > flow.rounds.length ||
        seen.has(r.roundNo) || !validNodes(r.nodes) || r.nodes.length !== template.size ||
        !r.nodes.every(n => template.get(n.nodeCode)?.sort === n.sort &&
          template.get(n.nodeCode).nodeName === n.nodeName)) return false
    seen.add(r.roundNo)
    if (active && r.roundNo === p.currentRound) {
      if (r.status !== 'RUNNING' || r.returnTime !== null ||
          !validPath(branchPath(flow, r.nodes), p.currentNode, p.nextNode, flow.returnNode)) return false
    } else if (r.status !== 'COMPLETED' || !time(r.returnTime) || !finished(r.nodes)) return false
  }
  return true
}

/** 校验 v3 完整快照。各分支独立计次，同一时刻最多一个分支在执行。 */
export function validProgress(p) {
  if (p?.schemaVersion !== 3 || (p.currentTime != null && !time(p.currentTime)) || ![p.planKey, p.planNo, p.planName].every(text) ||
      !validNodes(p.mainNodes) || !Array.isArray(p.branches)) return false
  const mainCodes = new Set(p.mainNodes.map(n => n.nodeCode))
  const flows = new Map()
  for (const flow of p.branches) {
    if (!validBranch(flow, mainCodes, p) || flows.has(flow.branchCode)) return false
    flows.set(flow.branchCode, flow)
  }
  if (p.planStatus === 'COMPLETED') {
    return p.currentNode === null && p.nextNode === null && p.currentRound === null &&
      p.currentBranch === null && finished(p.mainNodes)
  }
  if (p.planStatus !== 'RUNNING' || !text(p.nextNode)) return false
  const main = ordered(p.mainNodes)
  if (p.currentBranch === null) {
    return p.currentRound === null && validPath(main, p.currentNode, p.nextNode)
  }
  const active = flows.get(p.currentBranch)
  return !!active && validPath(main, active.fromNode, null)
}
