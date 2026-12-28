/* Dedicated manual Exocet searches and their selectable, applicable proofs. */
(function installExocetSearch(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};
  function targetText(record, core) {
    const roles = record.targetRoles?.length ? '; ' + ['Endo-Target', 'Exo-Target'].map(role => {
      const cells = record.targetRoles.filter(item => item.role === role).map(item => item.cell);
      return cells.length ? role + ' ' + core.cellGroupName(cells) : '';
    }).filter(Boolean).join('; ') : '';
    return record.targetGroups?.length ? '; Target groups {' + record.targetGroups.map(group =>
      core.cellGroupName(group.cells) + (group.lockedDigit ? ' with locked non-base (' + group.lockedDigit + ') in '
        + core.sectorGroupName([group.lockedSector]) : '')).join('; ') + '}' + roles : '; Targets ' + core.cellGroupName(record.targets) + roles;
  }
  function reportRemovals(record) {
    return [...record.eliminations, ...(record.promotionPeerRemovals || [])];
  }
  function directText(record, core) {
    return compactDirectText(record, core);
  }
  function compactDirectText(record, core) {
    const entries = record.directRules || [];
    if (!entries.length) return '';
    const byDigit = new Map();
    for (const entry of entries) {
      const digit = String(entry.digit);
      if (!byDigit.has(digit)) byDigit.set(digit, { rules: new Set(), cells: new Set(), houses: new Set() });
      const group = byDigit.get(digit);
      group.rules.add(String(entry.rule));
      for (const cell of entry.cells || []) group.cells.add(cell);
      for (const house of entry.houses || []) group.houses.add(house);
    }
    const items = [...byDigit.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([digit, group]) => {
      const ruleNumbers = [...group.rules].sort((a, b) => Number(a) - Number(b));
      const ruleText = ruleNumbers.includes('11') && ruleNumbers.includes('12')
        ? 'base/S-cell footprint'
        : ruleNumbers.length === 1 ? 'direct footprint' : 'combined direct footprint';
      const locations = core.cellGroupName([...group.cells].sort((a, b) => a - b));
      const houses = group.houses.size ? ' in ' + core.sectorGroupName([...group.houses].sort((a, b) => a - b)) : '';
      return '(' + digit + ') ' + ruleText + ' at ' + locations + houses;
    });
    return '; Direct checks {' + items.join('; ') + '}';
  }
  function conditionalText(record,core) {
    const locks=[...new Set((record.conditionalLocks || []).map(item=>
      '('+item.digit+') '+core.sectorGroupName([item.house])+' in '+core.cellGroupName(item.cells)
      +' in every legal assignment'))];
    return locks.length ? '; Target-house locks {'+locks.join('; ')+'}' : '';
  }
  function recordLabel(record) {
    const classification = record.classification;
    if (!classification) return record.name;
    // JE+ is already the established visible proof name; keep it stable
    // while the structured classification carries its AHS extension.
    if (classification.extension === 'JE+') return record.name;
    if (classification.extension === 'Exocet+') return record.name;
    if (classification.family === 'Double Exocet') return record.name;
    if (classification.extension === 'Almost · Condition 4') {
      return record.name;
    }
    return record.name;
  }
  function alsLocation(component, core) {
    const cells = component.base || [];
    const sector = (core.UNITS || []).findIndex((unit, index) => index >= 18
      && cells.length && cells.every(cell => unit.includes(cell)));
    if (sector >= 18) {
      const positions = cells.map(cell => core.UNITS[sector].indexOf(cell) + 1)
        .sort((a, b) => a - b).join('');
      return 'b' + (sector - 17) + 'p' + positions;
    }
    return core.cellGroupName(cells);
  }
  function reciprocalProofText(record, core) {
    const proof = record.plainDoubleProof || {};
    const reciprocal = proof.reciprocalControls || {};
    const [left, right] = record.components;
    const controls = [
      { targets: reciprocal.leftTargetsByRightBase, base: right.base },
      { targets: reciprocal.rightTargetsByLeftBase, base: left.base },
    ].filter(item => item.targets?.length).map(item =>
      core.cellGroupName(item.targets) + ' see every cell of ' + core.cellGroupName(item.base));
    const models = record.models || [];
    const values = (model, cells) => cells.map(cell => model.find(item => item.cell === cell)?.digit);
    const targetOrders = record.components.flatMap(component => component.targets);
    const tuples = [...new Set(models.map(model => values(model, targetOrders))
      .filter(tuple => tuple.every(Boolean))
      .map(tuple => tuple.slice(0, left.targets.length).join('') + '/' + tuple.slice(left.targets.length).join('')))];
    let text = '; each chosen base digit must appear in its own target pair';
    if (controls.length) text += '; opposite-base peers {' + controls.join('; ') + '}';
    text += '; ' + record.legalAssignments + ' assignments pass house matching and joint digit-template checks';
    if (tuples.length) {
      const names = targetOrders.map(cell => core.cellGroupName([cell]));
      const leftNames = names.slice(0, left.targets.length).join(',');
      const rightNames = names.slice(left.targets.length).join(',');
      text += '; surviving target tuples (' + leftNames + ' / ' + rightNames + ') {' + tuples.join(', ') + '}';
    }
    if (proof.sharedControlCells?.length) {
      text += '; ' + core.cellGroupName(proof.sharedControlCells) + ' see all four base cells';
      const usedInEveryModel = models.length
        ? record.digits.filter(digit => models.every(model => values(model, record.base).includes(digit))) : [];
      if (usedInEveryModel.length) {
        text += ', excluding {' + usedInEveryModel.join('') + '} used by the bases in every assignment';
      }
    }
    return text;
  }
  function format(record, core) {
    if (record.proofKind === 'alc-dof-cover') {
      const proof = record.alcProof || {};
      const nodes = proof.nodes || [];
      const als = nodes.filter(node => node.family === 'ALS').map(node =>
        'ALS DOF ' + node.dof + ': ' + core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}').join(' + ');
      const ahs = nodes.filter(node => node.family === 'AHS').map(node =>
        'AHS DOF ' + node.dof + ': ' + core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}').join(' + ');
      return 'Exocet · ALS/AHS DOF: ' + als + '; AHS covers {' + ahs + '}; Targets '
        + core.cellGroupName(record.targets || []) + '; verified Strmckr ALS/AHS/ALC proof'
        + ' => ' + core.formatRemovals(record.eliminations);
    }
    if (record.complexProof) {
      const { truthHouses, prerequisites, templates } = record.complexProof;
      const hiddenSingles = prerequisites.length ? '; Hidden singles ' + prerequisites.map(item =>
        core.cellName(item.cell) + '=' + item.digit).join(', ') : '';
      const deductions = ' => ' + core.formatRemovals(record.eliminations);
      if (templates) {
        const proof = templates.map(({ digit, cells }) => '(' + digit + ') ' +
          cells.map(template => '{' + core.cellGroupName(template) + '}').join(' ')).join('; ');
        return 'Complex Exocet: (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base)
          + targetText(record, core) + '; representation: David templates; Digit templates ' + proof + hiddenSingles + deductions;
      }
      const ahs = (record.coverProof.extraAhs || []).map(node => {
        const cells = [...new Set(node.atoms.map(item => item.cell))];
        return core.cellGroupName(cells) + ' {' + node.digits.join('') + '}';
      });
      return 'Complex Exocet: ALS DOF ' + record.alsProof.dof + ': ' + core.cellGroupName(record.base)
        + ' {' + record.digits.join('') + '}; Truth AHS covers ' + core.sectorGroupName(truthHouses)
        + ' (3+' + (truthHouses.length - 3) + ', order ' + truthHouses.length + ')' + targetText(record, core)
        + '; representation: Champagne ALS/AHS'
        + (ahs.length ? '; Target AHS ' + ahs.join(' + ') : '')
        + hiddenSingles + deductions;
    }
    if(record.proofKind==='msls-combination') {
      const proof=record.msls;
      const covers=proof.covers.map(item=>'('+item.digit+')'+core.sectorGroupName([item.house])).join(', ');
      const pairs=proof.singleTruthPairs.map(pair=>'('+pair.digits.join('')+')'+core.cellGroupName(pair.cells)).join(', ');
      const outside=proof.outsideCounts.map(item=>'('+item.digit+') exactly '+item.count+' in '+core.cellGroupName(item.cells)
        +' [4 boxes − '+item.givenCount+' placed − '+item.loopCount+' loop truths]').join('; ');
      return recordLabel(record)+': ('+record.digits.join('')+') Base '+core.cellGroupName(record.base)+targetText(record,core)
        +'; Cross '+core.sectorGroupName(record.crossLines)
        +'; MSLS 16 cells / 16 saturated sector-digit covers {'+covers+'} at '+core.cellGroupName(proof.cells)
        +'; placed digits in the four pivot boxes {'+proof.givens.map(item=>'('+item.digit+')'+core.cellGroupName([item.cell])).join(', ')+'}'
        +'; JE Covers {'+record.covers.map(item=>'('+item.digit+') '+core.sectorGroupName(item.houses)).join('; ')+'}'
        +'; each base digit occurs twice in connectors '+core.cellGroupName(proof.connectors.flatMap(item=>item.cells))
        +'; locked quads {'+proof.quads.map(quad=>core.cellGroupName(quad.cells)+' ['+quad.proof+']').join('; ')+'}'
        +(pairs?'; Single Truth Pairs {'+pairs+'}; complete local count check excludes the 0/2 and 2/0 splits':'')
        +(outside?'; outside counts {'+outside+'}':'')
        +(record.templateCheck?'; one-digit templates must satisfy the saturated covers and all locked quads':'')
        +'; ordinary counting, no uniqueness assumption => '+core.formatRemovals(record.eliminations);
    }
    if (record.proofKind === 'double') return recordLabel(record) + ': '
      + record.components.map(component => '(' + component.digits.join('') + ') Base '
        + core.cellGroupName(component.base) + targetText(component, core)
        + (component.generalizedCross ? '; mixed Cross '+core.sectorGroupName(component.crossLines)
          + '; S-cell capacity requires a target for each true base digit' : '; Cross '+core.sectorGroupName(component.crossLines))).join(' & ')
      + '; cross-lines ' + core.sectorGroupName(record.crossLines)
      + '; ' + record.legalAssignments + ' compatible joint assignments; simultaneous target and house constraints'
      + (record.templateCheck ? '; JE template check against the combined assignment' : '')
      + compactDirectText(record, core)
      + conditionalText(record, core)
      + ' => ' + core.formatRemovals(record.eliminations);
    if (record.proofKind === 'weak') {
      const proof=record.weakProof || {};
      const givens=(proof.givens || []).map(item=>'('+item.digit+')'+core.cellGroupName([item.cell])).join(', ');
      const ak = proof.ak;
      const akText = ak
        ? '; AK mode: Y '+core.cellGroupName(ak.yCells)+'; X lost '+core.cellGroupName(ak.xCells)
          +'; Z '+core.cellGroupName(ak.zCells)+'; W '+core.cellGroupName(ak.wCells)
          +'; conditional consequences: T1=T2=Z={' + ak.digits.join('') + '}, W<>' + ak.digits.join('')
        : '';
      return recordLabel(record)+': ('+record.digits.join('')+') Base '+core.cellGroupName(record.base)
        +'; Targets '+core.cellGroupName(record.targets)+'; Cross '+core.sectorGroupName(record.crossLines)
        +'; corner-block givens {'+givens+'}; X lost in '+core.sectorGroupName([proof.lostLine])
        + akText
        +'; target removals excluded by all '+record.legalAssignments+' compatible base-digit template combinations'
        +' => '+core.formatRemovals(record.eliminations);
    }
    if (record.proofKind === 'mutant-exocet') {
      const proof = record.mutantProof || {};
      const witnesses = (proof.witnesses || []).map(item =>
        '(' + item.digit + ') reaches ' + item.count + ' template' + (item.count === 1 ? '' : 's'));
      return 'Mutant Exocet: (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base)
        + '; disjoint targets ' + core.cellGroupName(record.targets)
        + '; SET/template proof {' + witnesses.join('; ') + '}'
        + ' => ' + core.formatRemovals(record.eliminations);
    }
    if (record.proofKind === 'inverse-exocet') {
      const proof = record.inverseProof || {};
      const ahs = (proof.controllingAhs || []).map(node =>
        'AHS DOF ' + node.dof + ': ' + core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}').join(' + ');
      const als = (proof.alsCovers || []).map(node =>
        'ALS DOF ' + node.dof + ': ' + core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}').join(' + ');
      return recordLabel(record) + ': (' + record.digits.join('') + ') controls {' + ahs
        + '}; covers {' + als + '}; ' + record.legalAssignments
        + ' compatible assignments => ' + core.formatRemovals(record.eliminations);
    }
    if (record.proofKind === 'grouped-senior') {
      const covers = record.covers.map(cover => '(' + cover.digit + ') '
        + (core.sectorGroupName(cover.houses) || 'no occurrences')).join('; ');
      return recordLabel(record) + ': (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base)
        + targetText(record, core) + '; Cross ' + core.sectorGroupName(record.crossLines)
        + '; S-cell covers {' + covers + '}; each true base digit reaches a target group'
        + '; both groups are occupied by different base digits in all ' + record.legalAssignments
        + ' compatible digit-template assignments => ' + core.formatRemovals(record.eliminations);
    }
    const targets = targetText(record, core);
    if (record.proofKind === 'plain-double' && !record.coverProof) {
      return recordLabel(record) + ': (' + record.digits.join('') + ') '
        + record.components.map(component => 'Base ' + core.cellGroupName(component.base) + targetText(component, core)).join(' & ')
        + reciprocalProofText(record, core)
        + ' => ' + core.formatRemovals(record.eliminations);
    }
    if (record.mode === 'Plain') {
      if (record.coverProof) {
        if (record.ahsRelationProof) {
          const proof = record.ahsRelationProof;
          const sets = proof.nodes.map(node => (node.firework ? 'Firework' : 'AHS DOF ' + node.dof)
            + ' (' + node.digits.join('') + ') ' + core.cellGroupName(node.cells || [])).join(' + ');
          return recordLabel(record) + ': ALS ' + core.cellGroupName(record.base) + ' {' + record.digits.join('') + '}'
            + targetText(record, core) + '; ' + proof.relation + ': ' + sets
            + '; additional ' + core.formatRemovals(proof.additional) + ' => ' + core.formatRemovals(reportRemovals(record));
        }
        const digits = record.digits.join('');
        // A cover may contain a fixed member which is not present in its
        // unsolved atom list.  Keep that member in the displayed footprint
        // so the Eureka text describes the actual AHS/row constraint.
        const footprint = node => core.cellGroupName(
          [...new Set((node.cells || [...(node.atoms || []), ...(node.fixed || [])].map(item => item.cell)))]
            .sort((a, b) => a - b));
        const { covers, almostCovers } = core.exocet.plainExocetLayout(record);
        const ahs = covers.map(footprint).join(' + ');
        const almostText = almostCovers.map(node => {
          const coverDigits = node.digits || record.digits;
          const size = new Set(node.cells || [...(node.atoms || []), ...(node.fixed || [])].map(item => item.cell)).size;
          const dof = node.dof ?? size - coverDigits.length;
          return '; Almost cover: AHS DOF ' + dof + ': ' + footprint(node) + ' {' + coverDigits.join('') + '}';
        }).join('');
        const baseAls = (record.coverProof.baseAls || [record.alsProof]).map(node =>
          'ALS DOF ' + node.dof + ': ' + (record.coverProof.jointOnly
            ? alsLocation({ base: node.cells }, core) : core.cellGroupName(node.cells))
          + ' {' + node.digits.join('') + '}');
        const baseText = baseAls.join(' + ');
        if (almostCovers.length || baseAls.length > 1) {
          const fixed = record.coverProof.covers.flatMap(node => node.fixed || [])
            .map(item => core.cellGroupName([item.cell]) + '=' + item.digit);
          return recordLabel(record) + ': ' + baseText + '; AHS covers {' + digits + '}: ' + ahs
            + almostText
            + (fixed.length ? '; fixed ' + fixed.join(', ') : '')
            + (record.coverProof.houseCheckedRemovals?.length ? '; house matching for '
              + (record.plainDoubleProof?.closedAhsNetwork
                ? record.coverProof.houseCheckedRemovals.length + ' removals'
                : core.formatRemovals(record.coverProof.houseCheckedRemovals)) : '')
            + ' => ' + core.formatRemovals(reportRemovals(record));
        }
        return recordLabel(record) + ': ' + baseText + '; AHS DOF {'
          + digits + '}: ' + ahs + ' => ' + core.formatRemovals(record.eliminations);
      }
      if (record.alsProof) {
        const witnesses = (record.plainProof?.digits || []).map(witness =>
          '(' + witness.digit + ') ' + core.cellGroupName(witness.pickedTemplate || [])
          + ' reaches ' + core.cellGroupName(record.targets || [])).join('; ');
        const assignment = record.plainProof?.assignmentRule
          ? '; assignment check: ' + record.plainProof.assignmentRule : '';
        const coverage = (record.plainProof?.targetCoverage || []).map(item =>
          '(' + item.digit + ') ' + core.cellGroupName(item.targets || [])).join('; ');
        return recordLabel(record) + ': (' + record.digits.join('') + ') ALS DOF '
          + record.alsProof.dof + ': ' + core.cellGroupName(record.base) + ' {'
          + record.digits.join('') + '}' + targets + '; each digit placed in the base must reach a target; '
          + record.legalAssignments + ' compatible assignments'
          + assignment
          + (coverage ? '; target coverage {' + coverage + '}' : '')
          + (witnesses ? '; digit witnesses {' + witnesses + '}' : '') + ' => '
          + core.formatRemovals(record.eliminations);
      }
      return recordLabel(record) + ': (' + record.digits.join('') + ') Base '
        + core.cellGroupName(record.base) + targets + '; each digit placed in the base must reach a target; '
        + record.legalAssignments + ' compatible assignments => '
        + core.formatRemovals(record.eliminations);
    }
    if (record.proofKind === 'x-rule') {
      const argument = record.uniquenessArgument;
      const groups = new Map();
      for (const proof of argument.xRegions) {
        const key = proof.region.join(',');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(proof);
      }
      return recordLabel(record) + ': (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base) + targets
        + '; ' + [...groups.values()].map(proofs => {
          const first = proofs[0], clues = [...new Map(proofs.flatMap(proof => proof.givens).map(item => [item.cell, item])).values()];
          return '16-cell X-region {' + core.cellGroupName(first.region) + '}; six two-cell scaffold nodes {'
            + first.scaffoldNodes.map(cells => core.cellGroupName(cells)).join(' + ') + '}; excluded crossings {'
            + core.cellGroupName(first.clearCrossings) + '}; original givens {' + [...new Set(clues.map(item => item.digit))]
              .sort((a,b) => a-b).map(digit => '(' + digit + ') ' + core.cellGroupName(clues.filter(item => item.digit === digit).map(item => item.cell))).join('; ')
            + '} occupy opposite box diagonals; reject ' + proofs.map(proof => '(' + proof.digits.join('') + ')').join(', ');
        }).join('; ')
        + '; assuming a unique solution: that base pair forces a deadly rectangle'
        + (record.ordinaryEliminations?.length ? '; ordinary JE effects retained in this complete proof' : '')
        + ' => ' + (record.eliminations.length ? core.formatRemovals(record.eliminations) : 'incompatible pair restrictions only (no direct candidate eliminations)');
    }
    if (record.requiresUnique) {
      const argument = record.uniquenessArgument;
      const pairs = argument.incompatiblePairs.map(pair => '(' + pair.join('') + ')').join(', ');
      const witnesses = [...new Map(argument.restrictedPairs.flatMap(pair => pair.threats)
        .map(threat => [(threat.family || 'UR') + ':' + threat.digits.join('') + ':' + core.cellGroupName(threat.cells)
          + ':' + JSON.stringify(threat.forcedBy), threat])).values()];
      const threats = witnesses.map(threat => '(' + threat.digits.join('') + ') ' + (threat.family || 'UR') + ' '
        + core.cellGroupName(threat.cells)).join('; ');
      return recordLabel(record) + ': (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base)
        + targets
        + (pairs ? '; incompatible base pairs ' + pairs : '; incompatible base-pair orientations')
        + '; Base-pair compatibility, assuming a unique solution: the rejected assignments force unavoidable constructs {' + threats + '}'
        + '; identical row/column/box footprints'
        + '; ' + argument.compatibleAssignments + ' of ' + argument.ordinaryAssignments + ' assignments remain'
        + (record.ordinaryEliminations?.length ? '; ordinary JE effects retained in this complete proof' : '')
        + (record.templateEliminations?.length ? '; JE template check after the uniqueness restriction' : '')
        + ' => ' + (record.eliminations.length ? core.formatRemovals(record.eliminations) : 'incompatible pair restrictions only (no direct candidate eliminations)');
    }
    const covers = record.covers.map(item => '(' + item.digit + ') '
      + (item.capacityProof ? 'S-cells cannot cover all '+item.capacityProof.crossLines.length+' cross-houses without a target'
        + (item.capacityProof.fullDigitCheck ? ' under full digit-template constraints' : '')
        : item.houses ? core.sectorGroupName(item.houses) || 'no occurrences' : 'more than two cover houses')).join('; ');
    const condition4 = record.condition4Proofs?.length ? '; Condition 4, ordinary JE branch: '+record.condition4Proofs.map(proof=>
      'if '+core.cellGroupName([proof.target])+' holds a base digit, mirror '+core.cellGroupName(proof.cells)
      +' can hold only non-base {'+[...new Set(proof.nonBaseSupport.map(item=>item.digit))].sort((a,b)=>a-b).join('')
      +'} by '+core.sectorGroupName([proof.house])+' matching').join('; ')
      +'; no place remains for the other true base digit; ordinary JE is impossible' : '';
    const conditional = condition4 || (record.mode === 'Almost' ? '; either the Exocet holds or (' + record.rogueDigit + ') '
      + (record.spoilers.length ? core.cellGroupName(record.spoilers) + ' is true' : 'occupies three S-cells')
      + '; common consequences of both cases' : '');
    const checks = record.houseChecks.length ? '; sector checks ' + core.sectorGroupName(record.houseChecks) : '';
    const crosslineValues = record.crosslineValues?.filter(item => item.fixed?.length).length
      ? '; crossline givens {' + record.crosslineValues.filter(item => item.fixed?.length)
        .map(item => '(' + item.digit + ') ' + core.cellGroupName(item.fixed)).join('; ') + '}' : '';
    const locked = record.lockedMembers?.length ? '; locked members {' + record.lockedMembers
      .map(item => '(' + item.digit + ') → ' + core.cellGroupName([item.cell])).join('; ')
      + '} when true in the bases' : '';
    const templateCheck = record.templateCheck ? '; JE template check: complete one-digit row/column/box templates'
      + ' must fit each base/target assignment' : '';
    const direct = directText(record, core);
    const conditionalLocks = conditionalText(record,core);
    const layout = record.targetLayout ? '; ' + (record.targetLayout.transferred
      ? record.targetLayout.transferred + ' transferred target' + (record.targetLayout.transferred === 1 ? '' : 's')
      : 'targets in the base band/stack')
      + (record.targetLayout.baseCrossLine ? '; target on the base cross-line' : '')
      + (record.targetLayout.mixed ? '; mixed row/column cross-houses; intersections count as one placement' : '') : '';
    return recordLabel(record) + ': (' + record.digits.join('') + ') Base ' + core.cellGroupName(record.base)
      + targets + layout + '; Cross ' + core.sectorGroupName(record.crossLines)
      + '; Covers {' + covers + '}' + locked + conditional + '; ' + record.legalAssignments + ' legal assignments' + checks + direct + conditionalLocks + templateCheck
      + crosslineValues + ' => ' + (record.forcedBaseGroups || []).map(group=>'('+group.digit+')'+core.cellGroupName(group.cells)+' must be true; ').join('')
      + (record.eliminations.length?core.formatRemovals(record.eliminations):'');
  }
  function stepFromRecord(record, candidates, grid, desc, applicable = true) {
    const placements=(record.placements || []).filter(item=>!grid[item.cell]&&candidates[item.cell]?.includes(item.digit));
    const removals = reportRemovals(record);
    const items = [...new Map([...removals.filter(item => !grid[item.cell] && candidates[item.cell]?.includes(item.digit)),
      ...placements.flatMap(item=>candidates[item.cell].filter(digit=>digit!==item.digit).map(digit=>({cell:item.cell,digit})))
    ].map(item=>[item.cell+':'+item.digit,item])).values()];
    const contradicted = removals.some(item => grid[item.cell] === item.digit)
      || (record.placements || []).some(item=>grid[item.cell]?grid[item.cell]!==item.digit:!candidates[item.cell]?.includes(item.digit));
    const marks = new Map();
    // Plain ALS-backed Exocets carry their base footprint in alsProof as well
    // as in the legacy base field.  Keep a normalized footprint for the
    // board renderer so the result cannot become text-only when the legacy
    // support list is empty.
    const previewBaseCells = record.base?.length ? record.base
      : (record.alsProof?.cells || []);
    const previewTargetCells = record.targets || [];
    if (record.mode === 'Plain' && record.alsProof) {
      for (const cell of previewBaseCells) for (const digit of record.digits || []) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'base');
      }
      for (const cell of previewTargetCells) for (const digit of record.digits || []) {
        if (candidates[cell]?.includes(digit) && !marks.has(cell + ':' + digit)) {
          marks.set(cell + ':' + digit, 'target');
        }
      }
      // Plain Exocets are proved by one compatible digit witness per base
      // digit. Show those witness atoms too; otherwise the board displays
      // only the ALS base and the target cells.
      for (const witness of record.plainProof?.digits || []) {
        for (const cell of witness.pickedTemplate || []) {
          if (!candidates[cell]?.includes(witness.digit)) continue;
          const atom = cell + ':' + witness.digit;
          if (!marks.has(atom)) marks.set(atom, 'template');
        }
      }
    }
    for(const item of record.msls?.givens || [])if(grid[item.cell]===item.digit) {
      marks.set(item.cell+':'+item.digit,'x-given');
    }
    if (record.mode !== 'Plain') {
      for (const item of record.templateSupport || []) if (candidates[item.cell]?.includes(item.digit)) {
        marks.set(item.cell + ':' + item.digit, 'template');
      }
    }
    for (const item of record.directSupport || []) if (candidates[item.cell]?.includes(item.digit)) {
      marks.set(item.cell + ':' + item.digit, record.mirrorCells?.includes(item.cell) ? 'mirror' : 'cross');
    }
    // Weak AK proofs carry four distinct footprints.  Keep those roles
    // visible instead of flattening every support atom into the generic
    // cross/S-cell colour.
    if (record.proofKind === 'weak' && record.weakProof?.ak) {
      const ak = record.weakProof.ak;
      for (const cell of ak.xCells || []) for (const digit of candidates[cell] || []) {
        marks.set(cell + ':' + digit, 'mirror');
      }
      for (const cell of ak.yCells || []) for (const digit of ak.lostPair || []) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'locked');
      }
      for (const cell of ak.zCells || []) for (const digit of ak.digits || []) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'locked');
      }
      for (const cell of ak.wCells || []) for (const digit of ak.digits || []) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'template');
      }
    }
    for (const item of record.proofKind === 'inverse-exocet' ? [] : record.support) if (candidates[item.cell]?.includes(item.digit)
      && (!record.coverProof?.baseAls || record.base.includes(item.cell))) {
      marks.set(item.cell + ':' + item.digit, record.base.includes(item.cell) ? 'base'
        : record.targets.includes(item.cell) ? 'target' : record.mirrorCells?.includes(item.cell) ? 'mirror' : 'cross');
    }
    const coverMarks = new Set();
    function markCover(cell, digit) {
      if (!candidates[cell]?.includes(digit)) return;
      const atom = cell + ':' + digit;
      coverMarks.add(atom);
      if (marks.get(atom) !== 'base') marks.set(atom, 'ahs');
    }
    // Some higher-order ALS/AHS records carry the verified footprint as
    // cells+digits but omit the derived atom list.  Keep those proofs
    // drawable instead of producing a text-only/blank result.
    const footprintAtoms = cover => {
      const explicit = [...(cover?.atoms || []), ...(cover?.fixed || [])];
      if (explicit.length) return explicit;
      return (cover?.cells || []).flatMap(cell => (cover?.digits || record.digits || [])
        .filter(digit => candidates[cell]?.includes(digit))
        .map(digit => ({ cell, digit })));
    };
    const extraCoverAtoms = (record.coverProof?.extraAhs || []).flatMap(footprintAtoms);
    // Fixed cover members are part of the proof footprint even though they
    // are not unsolved candidate atoms.  Include them for AHS highlighting
    // and linked-cell reporting, while eliminations continue to use only
    // unsolved candidates.
    const coverAtoms = [...(record.coverProof?.covers || []).flatMap(footprintAtoms), ...extraCoverAtoms];
    const extraCoverCells = new Set(extraCoverAtoms.map(item => item.cell));
    for (const { cell, digit } of coverAtoms) {
      markCover(cell, digit);
    }
    if (record.complexProof) {
      for (const { digit, cells } of record.complexProof.templates || []) for (const cell of new Set(cells.flat())) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'template');
      }
      for (const cell of previewBaseCells) for (const digit of record.digits) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'base');
      }
      for (const cell of previewTargetCells) for (const digit of record.digits) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'target');
      }
      for (const { cell, digit } of extraCoverAtoms) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'locked');
      }
      for (const { cell, digit } of record.complexProof.prerequisites) {
        if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'locked');
      }
    }
    if (record.proofKind === 'inverse-exocet') {
      const inverse = record.inverseProof || {};
      for (const node of inverse.controllingAhs || []) for (const cell of node.cells) {
        for (const digit of node.digits || []) if (candidates[cell]?.includes(digit)) {
          markCover(cell, digit);
        }
      }
      for (const [index, node] of (inverse.alsCovers || []).entries()) for (const cell of node.cells) {
        const role = index === 0 ? 'base' : 'base-' + Math.min(index, 5);
        for (const digit of node.digits || []) if (candidates[cell]?.includes(digit)) {
          marks.set(cell + ':' + digit, role);
        }
      }
    }
    const alsBaseShade = new Map();
    const alsBases = record.inverseProof?.alsCovers || record.coverProof?.baseAls
      || (record.proofKind === 'plain-double' ? record.components.map(component => component.alsProof) : []);
    const maxShade = record.inverseProof ? 5 : 3;
    for (const [index, node] of alsBases.entries()) {
      if (index > 0 && index <= maxShade) for (const cell of node.cells) {
        if (record.inverseProof?.alsCovers.slice(index + 1).some(other => other.cells.includes(cell))) continue;
        alsBaseShade.set(cell, index);
      }
    }
    // A reciprocal plain Double is still an ALS-base proof even when it has
    // no closed ALS/AHS network.  Keep its two base shades visible instead of
    // treating the fallback result as text-only.
    if (record.mode === 'Plain' && (record.proofKind !== 'plain-double' || record.coverProof)) {
      const nodes = record.coverProof?.baseAls || [{ cells: record.base, digits: record.digits }];
      for (const node of nodes) for (const cell of node.cells) for (const digit of node.digits) {
        if (!candidates[cell]?.includes(digit)) continue;
        const shade = alsBaseShade.get(cell);
        marks.set(cell + ':' + digit, shade ? 'base-' + shade : 'base');
      }
    }
    if (record.mode === 'Plain' && record.proofKind === 'plain-double' && !record.coverProof) {
      for (const [index, component] of (record.components || []).entries()) {
        const role = index === 0 ? 'base' : 'base-' + Math.min(index, 3);
        for (const cell of component.base || []) for (const digit of record.digits || []) {
          if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, role);
        }
        for (const cell of component.targets || []) for (const digit of record.digits || []) {
          if (candidates[cell]?.includes(digit) && !marks.has(cell + ':' + digit)) {
            marks.set(cell + ':' + digit, 'target');
          }
        }
      }
      for (const cell of record.plainDoubleProof?.sharedControlCells || []) {
        for (const digit of record.digits || []) {
          if (candidates[cell]?.includes(digit) && !marks.has(cell + ':' + digit)) {
            marks.set(cell + ':' + digit, 'cross');
          }
        }
      }
    }
    for (const [cell, shade] of alsBaseShade) for (const digit of record.digits) {
      const atom = cell + ':' + digit;
      if (marks.get(atom) === 'base') marks.set(atom, 'base-' + shade);
    }
    if (record.mode !== 'Plain') for(const item of record.mslsSupport || [])if(candidates[item.cell]?.includes(item.digit)
      &&!record.base.includes(item.cell)&&!record.targets.includes(item.cell))marks.set(item.cell+':'+item.digit,'template');
    for (const group of record.targetGroups || []) if (group.lockedDigit) for (const cell of group.cells) {
      if (candidates[cell]?.includes(group.lockedDigit)) marks.set(cell + ':' + group.lockedDigit, 'locked');
    }
    for (const cell of record.spoilers) if (candidates[cell]?.includes(record.rogueDigit)) marks.set(cell + ':' + record.rogueDigit, 'spoiler');
    for(const item of record.quadSupport || [])if(candidates[item.cell]?.includes(item.digit)
      && !record.base.includes(item.cell)&&!record.targets.includes(item.cell))marks.set(item.cell+':'+item.digit,'locked');
    for(const proof of record.condition4Proofs || [])for(const item of proof.nonBaseSupport) {
      if(grid[item.cell]===item.digit||candidates[item.cell]?.includes(item.digit))marks.set(item.cell+':'+item.digit,'mirror');
    }
    for(const group of record.forcedBaseGroups || [])for(const cell of group.cells) {
      if(candidates[cell]?.includes(group.digit))marks.set(cell+':'+group.digit,'locked');
    }
    const internalCells = new Set(record.coverProof
      ? [...previewBaseCells, ...coverAtoms.map(item => item.cell)]
      : [...previewBaseCells, ...previewTargetCells, ...record.sCells, ...(record.mirrorCells || []),
        ...(record.conditionalLocks || []).flatMap(lock => lock.cells),
        ...(record.condition4Proofs || []).flatMap(proof => proof.cells),
        ...(record.inverseProof?.controllingAhs || []).flatMap(node => node.cells),
        ...(record.inverseProof?.alsCovers || []).flatMap(node => node.cells),
        ...(record.plainDoubleProof?.sharedControlCells || [])]);
    const highlightedPlacements = new Set();
    if (!contradicted) for (const item of record.placements || []) {
      if (!internalCells.has(item.cell)) continue;
      const alreadyReduced = record.proofKind === 'reciprocal-als-cover'
        && (grid[item.cell] === item.digit || candidates[item.cell]?.length === 1);
      if (!applicable && !alreadyReduced) continue;
      if (grid[item.cell] === item.digit || candidates[item.cell]?.includes(item.digit)) {
        marks.set(item.cell + ':' + item.digit, 'placement');
        highlightedPlacements.add(item.cell);
      }
    }
    const threats = record.uniquenessArgument?.restrictedPairs.flatMap(pair => pair.threats) || [];
    for (const threat of threats) for (const cell of threat.dangerCells) for (const digit of threat.domains?.find(item => item.cell === cell)?.digits || threat.digits) {
      if (candidates[cell]?.includes(digit)) marks.set(cell + ':' + digit, 'uniqueness');
    }
    const xRegions = record.proofKind === 'x-rule' ? record.uniquenessArgument.xRegions : [];
    for (const proof of xRegions) for (const item of proof.givens) {
      if (grid[item.cell] === item.digit) marks.set(item.cell + ':' + item.digit, 'x-given');
    }
    return { tech: 'exocet', desc, at: record.base, digits: record.digits,
      exocetRecord: record, exocetApplicable: applicable && !contradicted,
      placements:applicable&&!contradicted?placements:[],
      elim: { items: applicable && !contradicted ? items : [] },
      exocetPreview: { base: new Set(previewBaseCells), alsBaseShade,
        targets: new Set(record.coverProof?.baseAls ? []
          : previewTargetCells.filter(cell => record.complexProof || !extraCoverCells.has(cell))),
        groupedTargets: new Set(record.complexProof ? record.targetGroups.filter(group => group.cells.length > 1)
          .flatMap(group => group.cells) : []),
        linkedAls: new Set(record.proofKind === 'inverse-exocet'
          ? (record.inverseProof?.alsCovers || []).flatMap(node => node.cells)
          : record.mode === 'Plain'
          ? (record.proofKind === 'plain-double' && !record.coverProof
            ? (record.components || []).flatMap(component => component.base || [])
            : previewBaseCells)
          : []),
        linkedAhs: new Set(record.proofKind === 'inverse-exocet'
          ? (record.inverseProof?.controllingAhs || []).flatMap(node => node.cells)
          : coverAtoms.map(item => item.cell)),
        condition4:new Set((record.condition4Proofs || []).flatMap(proof=>proof.cells)),
        placements: highlightedPlacements,
        uniqueness: new Set(threats.flatMap(threat => threat.dangerCells)),
        xRegion: new Set(xRegions.flatMap(proof => proof.region)),
        xGivens: new Set([...xRegions.flatMap(proof => proof.givens.map(item => item.cell)),
          ...(record.msls?.givens || []).map(item=>item.cell)]),
        cross: new Set(record.sCells.filter(cell => (!record.companions.includes(cell) || record.relaxedCompanions?.includes(cell))
          && !record.base.includes(cell) && !record.targets.includes(cell) && !record.mirrorCells?.includes(cell))), marks, coverMarks } };
  }
  function markPreview(mark, preview, atom, isElimination) {
    if (isElimination) return false;
    const role = preview?.marks.get(atom);
    if (!role) return false;
    mark.classList.add(role === 'ahs' ? 'ahs-record-digit' : 'exocet-' + role + '-digit');
    if ((role === 'base' || role.startsWith('base-')) && preview.coverMarks?.has(atom)) {
      mark.classList.add('exocet-base-cover-digit');
    }
    return true;
  }
  function renderPlainFolders(section, records, appendRecord, core) {
    const doc = section.ownerDocument;
    const families = ['', 'Exocet', 'Double', 'Triple', 'Quad'];
    const groups = new Map();
    for (const record of records) {
      const { baseCount, almostCovers } = core.exocet.plainExocetLayout(record);
      const family = families[baseCount] || 'Linked';
      if (!groups.has(family)) groups.set(family, { regular: [], almost: [] });
      groups.get(family)[almostCovers.length ? 'almost' : 'regular'].push(record);
    }
    function folder(parent, label, count) {
      const details = doc.createElement('details'); details.className = 'chain-subcategory exocet-result-folder';
      const title = doc.createElement('summary');
      title.textContent = label + ' · ' + count + (count === 1 ? ' result' : ' results');
      details.appendChild(title);
      parent.appendChild(details);
      return details;
    }
    const singles = groups.get('Exocet');
    for (const record of singles?.regular || []) appendRecord(section, record);
    for (const family of ['Double', 'Triple', 'Quad', 'Linked']) {
      const group = groups.get(family);
      if (!group) continue;
      const parent = folder(section, family, group.regular.length + group.almost.length);
      for (const record of group.regular) appendRecord(parent, record);
      if (group.almost.length) {
        const almost = folder(parent, 'Almost', group.almost.length);
        for (const record of group.almost) appendRecord(almost, record);
      }
    }
    if (singles?.almost.length) {
      const almost = folder(section, 'Almost', singles.almost.length);
      for (const record of singles.almost) appendRecord(almost, record);
    }
  }
  function create({ core, getContext, elements, actions }) {
    const reports = new Map(), sources = new Map();
    let buttons = new Map(), previous = null, notes = new Map(), epoch = 0;
    // The browser element supports closest(); lightweight test elements may
    // not, so family-page wiring simply remains inactive in that harness.
    const panel = elements.results.closest?.('#exocetPanel') || null;
    const familyTabs = [...(panel?.querySelectorAll('[data-exocet-family-tab]') || [])];
    const familyPages = [...(panel?.querySelectorAll('[data-exocet-family-page]') || [])];
    const selectFamily = family => {
      for (const tab of familyTabs) {
        const active = tab.dataset.exocetFamilyTab === family;
        tab.classList.toggle('selected', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      for (const page of familyPages) page.hidden = page.dataset.exocetFamilyPage !== family;
    };
    for (const tab of familyTabs) tab.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      selectFamily(tab.dataset.exocetFamilyTab);
    });
    if (familyTabs.length) selectFamily('champagne');
    const sourceState = context => app.symmetricalPlacement.captureReport(context.givens, context.grid, context.candidates, context.variants);
    const compatibility = (source, context) => app.symmetricalPlacement.reportCompatibility(source,
      context.givens, context.grid, context.candidates, context.variants);
    function reset() {
      epoch++; reports.clear(); sources.clear(); buttons.clear(); notes.clear(); previous = null;
      if (getContext().activeStep?.exocetRecord) actions.setActiveStep(null);
      elements.results.textContent = 'No Exocet search has been run.';
    }
    function refresh() {
      const context = getContext();
      if ([...sources.values()].some(source => !compatibility(source, context).samePuzzle)) { reset(); return; }
      const active = context.activeStep;
      if (active?.exocetRecord) {
        const source = active.exocetSource;
        const valid = source && source === sources.get(active.exocetRecord.mode) && compatibility(source, context).applicable
          && (!active.exocetRecord.requiresUnique || context.includeUniqueness === true);
        actions.setActiveStep({ ...stepFromRecord(active.exocetRecord, context.candidates, context.grid, active.desc, !!valid), exocetSource: source });
      }
      const selected = active?.exocetRecord;
      if (selected !== previous) {
        buttons.get(previous)?.classList.remove('selected');
        buttons.get(previous)?.setAttribute('aria-pressed', 'false');
        buttons.get(selected)?.classList.add('selected');
        buttons.get(selected)?.setAttribute('aria-pressed', 'true');
        previous = selected;
      }
      for (const [mode, note] of notes) {
        const valid = compatibility(sources.get(mode), context).applicable;
        note.hidden = valid;
        if (!valid && !note.textContent) note.textContent = 'Previous results retained. Run this search again before applying them to the changed candidate grid.';
      }
    }
    function render() {
      elements.results.textContent = ''; buttons = new Map(); notes = new Map(); previous = null;
      const doc = elements.results.ownerDocument;
      for (const mode of ['Plain', 'Plain-Almost', 'Inverse', 'Inverse-Almost', 'Complex', 'JR', 'JE', 'SR', 'Weak', 'Complex-David', 'Almost']) {
        if (!reports.has(mode)) continue;
        const rawList = reports.get(mode).results;
        const moveKey = record => JSON.stringify({
          eliminations: (record.eliminations || []).map(item => `${item.cell}:${item.digit}`).sort(),
          placements: (record.placements || []).map(item => `${item.cell}:${item.digit}`).sort(),
        });
        const juniorMoves = mode === 'SR' && reports.has('JR')
          ? new Set(reports.get('JR').results.map(moveKey)) : null;
        // SR is deliberately searched independently because it can prove
        // effects that JR cannot. Hide only an exactly identical move when
        // JR already supplies the same eliminations/placements; the distinct
        // Senior proof remains visible whenever it adds anything.
        const list = juniorMoves
          ? rawList.filter(record => !juniorMoves.has(moveKey(record)))
          : rawList;
        const section = doc.createElement('details'); section.className = 'chain-subcategory'; section.open = true;
        const summary = doc.createElement('summary');
        summary.textContent = (mode === 'Plain' ? 'Exocet · Champagne' : mode === 'Plain-Almost' ? 'Almost Exocet · Champagne' : mode === 'Inverse' ? 'Inverse Exocet · Champagne' : mode === 'Inverse-Almost' ? 'Almost Inverse Exocet · Champagne' : mode === 'JR' ? 'Junior Exocet · JR' : mode === 'JE' ? 'Junior Exocet · JE · Types 2–4' : mode === 'SR' ? 'Senior Exocet · SR' : mode === 'Complex' ? 'Complex Exocet · Champagne' : mode === 'Complex-David' ? 'Complex Exocet · David P Bird' : mode === 'Weak' ? 'Weak Exocet' : 'Almost Exocet · David P Bird')
          + ' · ' + list.length + (list.length === 1 ? ' result' : ' results');
        section.appendChild(summary);
        const note = doc.createElement('p'); note.hidden = true; notes.set(mode, note); section.appendChild(note);
        if (!list.length) { const empty = doc.createElement('p'); empty.textContent = 'No eliminations found.'; section.appendChild(empty); }
        function appendRecord(parent, record) {
          const button = doc.createElement('button'); button.type = 'button'; button.className = 'chain-result';
          button.textContent = format(record, core); button.setAttribute('aria-pressed', 'false');
          buttons.set(record, button);
          button.addEventListener('click', () => {
            if (getContext().busy) return;
            actions.clearSelection();
            const context = getContext(), source = sources.get(mode);
            const valid = compatibility(source, context).applicable && (!record.requiresUnique || context.includeUniqueness === true);
            actions.setActiveStep({ ...stepFromRecord(record, context.candidates, context.grid, button.textContent, valid), exocetSource: source });
            actions.renderBoard(); actions.renderActions(); actions.focusMap();
            actions.setStatus(record.name + ' result selected.' + (valid ? '' : ' Run Search again before applying it.'), valid ? 'ok' : 'warn');
          });
          parent.appendChild(button);
        }
        if (mode === 'Plain') renderPlainFolders(section, list, appendRecord, core);
        else for (const record of list) appendRecord(section, record);
        elements.results.appendChild(section);
      }
      refresh();
    }
    function run(mode) {
      const context = getContext(); if (context.busy) return;
      const settings = context.exocetSettings || {};
      const numberSetting = (value, fallback, min, max) => Math.max(min, Math.min(max, Number(value) || fallback));
      const source = sourceState(context), runEpoch = ++epoch, token = actions.setBusy(true);
      actions.openReportPanel(elements.results);
      actions.setStatus('Searching ' + mode + ' Exocets…');
      actions.scheduleSearch(async () => {
        try {
          const report = await actions.runSearchWorker('exocet', {
            mode, grid: [...context.grid], candidateGrid: core.cloneCandidates(context.candidates), variantSettings: { ...context.variants },
            plainVariant: mode === 'Plain' ? 'regular' : mode === 'Plain-Almost' ? 'almost' : undefined,
            inverseVariant: mode === 'Inverse' ? 'regular' : mode === 'Inverse-Almost' ? 'almost' : undefined,
            givens: [...context.givens], includeUniqueness: context.includeUniqueness === true,
            includeLinkedTemplateFootprint: mode === 'Plain' || mode === 'Plain-Almost',
            includeLinkedTemplateNetworks: mode === 'Plain' || mode === 'Plain-Almost',
            minLinkedAlsDof: numberSetting(settings.minAlsDof, 0, 0, 8),
            maxLinkedAlsDof: numberSetting(settings.maxAlsDof, 3, 0, 8),
            maxLinkedAls: numberSetting(settings.maxAls, 4, 1, 9),
            minLinkedAhs: numberSetting(settings.minAhs, 3, 1, 9),
            maxLinkedAhs: numberSetting(settings.maxAhs, 6, 1, 9),
            primaryLinkedAhs: numberSetting(settings.primaryAhs, 3, 1, 9),
            minLinkedAhsDof: numberSetting(settings.minAhsDof, 1, 0, 8),
            maxLinkedAhsDof: numberSetting(settings.maxAhsDof, 3, 0, 8),
            minLinkedExtraAhsDof: numberSetting(settings.minExtraAhsDof, 1, 0, 8),
            maxLinkedExtraAhsDof: numberSetting(settings.maxExtraAhsDof, 3, 0, 8),
            maxInverseAls: numberSetting(settings.maxAls, 4, 1, 9),
            minInverseAlsDof: numberSetting(settings.minAlsDof, 0, 0, 8),
            maxInverseAlsDof: numberSetting(settings.maxAlsDof, 3, 0, 8),
            minInverseAhs: numberSetting(settings.minAhs, 1, 1, 9),
            maxInverseAhs: numberSetting(settings.maxAhs, 6, 1, 9),
            minInverseAhsDof: numberSetting(settings.minInverseAhsDof, 1, 0, 8),
            maxInverseAhsDof: numberSetting(settings.maxInverseAhsDof, 8, 0, 8),
            minInverseExtraAlsDof: numberSetting(settings.minInverseExtraAlsDof, 0, 0, 8),
            maxInverseExtraAlsDof: numberSetting(settings.maxInverseExtraAlsDof, 8, 0, 8),
            maxLinkedBaseChecks: 20000,
            maxLinkedAhsChecks: 20000,
          });
          if (runEpoch !== epoch || !compatibility(source, getContext()).applicable) return;
          if (getContext().activeStep?.exocetRecord?.mode === mode) actions.setActiveStep(null);
          reports.set(mode, report); sources.set(mode, source);
          render();
          actions.renderBoard(); actions.renderActions();
          actions.setStatus(mode + ' Exocet search complete: ' + report.results.length + ' results.', 'ok');
        } catch (error) {
          if (!actions.isSearchCancelled(error)) actions.setStatus('Could not search Exocets: ' + (error.message || error), 'warn');
        } finally { actions.setBusy(false, token); }
      }, 20);
    }
    return { run, reset, refresh };
  }
  app.exocetSearch = { create, format, stepFromRecord, markPreview };
})(typeof window !== 'undefined' ? window : globalThis);
