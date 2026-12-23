import test from 'node:test'
import assert from 'node:assert/strict'
import { roadmapPosition, milestones, QUESTS, totalXp, totalMax, XP_TASK, XP_BOSS } from '../src/lib/quests.js'
import { skillTreeLayout, phaseSkillSelection, campaignPoints } from '../src/lib/roadmapMap.js'

test('campaign visual represents all real phases; the career route stays available in parallel',()=>{
  assert.deepEqual(campaignPoints.map(p=>p.id),QUESTS.map(q=>q.id))
  assert.equal(campaignPoints.filter(p=>p.parallel).length,1)
  assert.equal(campaignPoints.find(p=>p.parallel).id,'carreira')
})

test('all skill trees include each milestone once, with coherent links and boss at the end, at every layout width',()=>{
  const {phases}=roadmapPosition(new Set())
  for(const phase of phases)for(const columns of [2,3,4]){
    const layout=skillTreeLayout(phase.entries,columns)
    assert.deepEqual(layout.nodes.map(n=>n.mission.key),phase.entries.map(m=>m.key))
    assert.equal(layout.nodes.at(-1).mission.id,'boss')
    assert.equal(layout.rows.at(-1).length,1)
    assert.ok(layout.rows.every(row=>row.length<=columns))
    assert.ok(layout.nodes.every(n=>n.x>0&&n.x<100&&n.y>0&&n.y<layout.height))
    const reachable=new Set([layout.nodes[0].mission.key])
    for(const edge of layout.edges){
      assert.equal(edge.to.row,edge.from.row+1)
      assert.ok(reachable.has(edge.from.mission.key))
      reachable.add(edge.to.mission.key)
    }
    assert.equal(reachable.size,phase.entries.length)
    assert.equal(layout.edges.length,new Set(layout.edges.map(e=>e.from.mission.key+'-'+e.to.mission.key)).size)
  }
  assert.deepEqual(skillTreeLayout([]),{rows:[],nodes:[],edges:[],height:0})
})

test('first incomplete skill is selected by default, but all phases and skills can be explored without locks',()=>{
  const completed=new Set(['cs50:python','spring:boss'])
  const position=roadmapPosition(completed)
  const auto=phaseSkillSelection(position.phases,null,null,completed,position.next)
  assert.equal(auto.phase.id,'cs50');assert.equal(auto.skill.key,'cs50:sql')
  const career=phaseSkillSelection(position.phases,'carreira',null,completed,position.next)
  assert.equal(career.skill.key,'carreira:cv')
  const boss=phaseSkillSelection(position.phases,'spring','spring:boss',completed,position.next)
  assert.equal(boss.skill.key,'spring:boss')
  const invalid=phaseSkillSelection(position.phases,'java','cs50:sql',completed,position.next)
  assert.equal(invalid.skill.key,'java:poo')
  assert.equal(totalXp(completed),XP_TASK+XP_BOSS)
})

test('campaign completion and selected chapter/mission work when every milestone is already valid',()=>{
  const completed=new Set(milestones.map(m=>m.key))
  const position=roadmapPosition(completed)
  const selected=phaseSkillSelection(position.phases,null,null,completed,position.next)
  assert.equal(position.next,undefined)
  assert.equal(position.validated,position.total)
  assert.equal(totalXp(completed),totalMax)
  assert.equal(selected.phase.id,'carreira')
  assert.equal(selected.skill.id,'boss')
})
