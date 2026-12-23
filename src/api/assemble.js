import { validProgress } from '../components/PlanProgress/validProgress.js'

// 业务编码和文案归后台所有。扩展类型需明确指定现有 SVG 的显示角色。
const roles = ['pending', 'running', 'completed']
const extensions = ['paused', 'exception', 'skipped', 'cancelled', 'custom']
const text = value => typeof value === 'string' && value.trim().length > 0

function check(condition, reason) {
  if (!condition) throw new Error('进度数据格式异常：' + reason)
}

/** 只检查记录接口自身的字段，避免用无效的模板标识发出第二个请求。 */
export function checkProgress(data) {
  check(text(data?.planNo) && text(data.planName) && text(data.flowCode) &&
    Number.isSafeInteger(data.version) && data.version > 0, '缺少计划或模板标识')
  check(Array.isArray(data.records) && (text(data.status) || Number.isSafeInteger(data.status)), '计划状态或执行记录错误')
}

/** 校验字典并保留编码类型，避免把字符串前导零或数值隐式转换。 */
function compileStatus(list) {
  check(Array.isArray(list), '缺少状态字典')
  const states = new Map()
  let fallback
  for (const item of list) {
    check(text(item?.descr) && (text(item.code) || Number.isSafeInteger(item.code)) &&
      !states.has(item.code), '状态编码重复或状态定义无效')
    const role = extensions.includes(item.type) ? item.displayAs : item.type
    check(roles.includes(role) && (item.displayAs === undefined || item.displayAs === role), '状态展示类型错误')
    check(item.default === undefined || typeof item.default === 'boolean', '默认标记错误')
    if (item.default) {
      check(!fallback && item.type === 'pending', '必须指定唯一默认待执行状态')
      fallback = item
    }
    states.set(item.code, { ...item, role: role.toUpperCase() })
  }
  check(fallback, '缺少默认待执行状态')
  function lookup(code) {
    check(states.has(code), '状态编码未定义')
    return states.get(code)
  }
  return { fallback, lookup }
}

// 不修改父组件传入的原始数组，禁止同级权重冲突。
function ordered(list) {
  const seen = new Set()
  for (const item of list) {
    check(Number.isSafeInteger(item?.sort) && item.sort > 0 && !seen.has(item.sort), '排序值无效或重复')
    seen.add(item.sort)
  }
  return [...list].sort((a, b) => a.sort - b.sort)
}

/** 建立路线索引。每个节点编码在整份模板中唯一，记录无需携带分支编码。 */
function compileTemplate(template, flowCode, version) {
  check(template?.code === flowCode && template.version === version, '模板编码或版本不匹配')
  check(text(template.descr) && Array.isArray(template.branches), '缺少流程名称或分支定义')
  const owners = new Map()
  const branchCodes = new Set()
  function nodesOf(list, owner) {
    check(Array.isArray(list) && list.length > 0, '路径缺少节点')
    return ordered(list).map(node => {
      check(text(node?.code) && text(node.descr) && !owners.has(node.code), '节点编码重复或名称为空')
      owners.set(node.code, owner)
      return { nodeCode: node.code, nodeName: node.descr, sort: node.sort }
    })
  }
  const main = nodesOf(template.nodes, null)
  const branches = ordered(template.branches).map(b => {
    check(text(b?.code) && !branchCodes.has(b.code) && text(b.descr) &&
      typeof b.repeat === 'boolean', '分支编码、名称或重复策略错误')
    branchCodes.add(b.code)
    check(owners.get(b.from) === null && owners.get(b.to) === null, '分支端点必须是主线节点')
    const nodes = nodesOf(b.nodes, b.code)
    const hints = {
      enter: b.enterText ?? '', exit: b.returnText ?? '', empty: b.emptyText ?? '',
      running: b.runningText ?? '', returned: b.returnedText ?? '',
    }
    if (b.policyText != null) hints.policy = b.policyText
    check(Object.values(hints).every(v => typeof v === 'string'), '分支提示必须是文本')
    return {
      branchCode: b.code, branchName: b.descr, fromNode: b.from, returnNode: b.to,
      allowRepeat: b.repeat, hints, nodes, path: nodes.map(n => n.nodeCode),
    }
  })
  return { flowCode, version, owners, main, branches }
}

/** 将完整的扁平记录转换为原组件快照。只补协议约定的未开始节点，不按时间猜测执行顺序。 */
export function assembleProgress({ template: definition, status, data }) {
  checkProgress(data)
  const template = compileTemplate(definition, data.flowCode, data.version)
  const { lookup, fallback } = compileStatus(status)
  const plan = lookup(data.status)
  check(plan.role === 'RUNNING' ? text(data.current) && text(data.next)
    : plan.role === 'COMPLETED' && data.current === null && data.next === null, '当前或下一节点错误')
  const currentBranch = data.current === null ? null : template.owners.get(data.current)
  const currentRound = data.currentRound ?? 0
  check(currentBranch !== undefined && Number.isSafeInteger(currentRound) &&
    (currentBranch === null ? currentRound === 0 : currentRound > 0), '当前分支与轮次不一致')

  // 各分支独立计次，同一轮的记录可以乱序。主线保存在独立的 0 轮中。
  const main = new Map()
  const groups = new Map(template.branches.map(b => [b.branchCode, new Map()]))
  for (const row of data.records) {
    const owner = template.owners.get(row?.code)
    check(owner !== undefined, '记录包含未知节点')
    const round = row.round === undefined ? 0 : row.round
    check(Number.isSafeInteger(round) && (owner === null ? round === 0 : round > 0), '轮次错误')
    check(lookup(row.status).role === 'PENDING' ? row.time == null : text(row.time),
      '节点状态或执行时间错误')
    let records = main
    if (owner !== null) {
      const rounds = groups.get(owner)
      if (!rounds.has(round)) rounds.set(round, new Map())
      records = rounds.get(round)
    }
    check(!records.has(row.code), '同一节点和轮次不能重复')
    records.set(row.code, row)
  }

  function populate(nodes, records, lastCode) {
    return nodes.map(n => {
      const row = records.get(n.nodeCode)
      check(row?.returnTime == null || (n.nodeCode === lastCode && lookup(row.status).role === 'COMPLETED' && text(row.returnTime)),
        '仅已完成的分支末节点可填写返回时间')
      return { ...n, status: lookup(row ? row.status : fallback.code).role, executeTime: row?.time ?? null }
    })
  }
  const branches = template.branches.map(b => {
    const last = b.path.at(-1)
    const rounds = [...groups.get(b.branchCode)].sort(([a], [z]) => a - z).map(([roundNo, records]) => {
      const active = b.branchCode === currentBranch && roundNo === currentRound
      return {
        roundNo, status: active ? 'RUNNING' : 'COMPLETED',
        returnTime: records.get(last)?.returnTime ?? null,
        nodes: populate(b.nodes, records, last),
      }
    })
    return { ...b, rounds }
  })
  const snapshot = {
    schemaVersion: 3, planKey: data.planKey ?? data.planNo, planNo: data.planNo, planName: data.planName,
    planStatus: plan.role, statusDescr: plan.descr, currentNode: data.current, nextNode: data.next,
    currentBranch, currentRound: currentRound || null, currentTime: data.currentTime,
    mainNodes: populate(template.main, main), branches,
  }
  check(validProgress(snapshot), '执行状态、节点顺序或分支返回记录不一致')
  return snapshot
}
