/* Standalone Unique Rectangle searches and result selection. */
(function installUniquenessSearch(global) {
  const app = global.StormDokuApp = global.StormDokuApp || {};

  function routeChoices(routes) {
    const first = routes.map(paths => paths[0]);
    return [first, ...routes.flatMap((paths, index) => paths.slice(1).map(path =>
      first.map((initial, slot) => slot === index ? path : initial)))];
  }

  function type9Proofs(record) {
    if (record.ring && record.ringPathOptions?.length) {
      const firstSideCount = record.ringPathOptions[0].length;
      return routeChoices(record.ringPathOptions.flat()).map(paths => ({
        ringPaths: [paths.slice(0, firstSideCount), paths.slice(firstSideCount)],
      }));
    }
    if (!record.externalForcing) return [];
    return record.witnesses.flatMap(witness => {
      const byGuardian = new Map();
      for (const path of witness.paths) {
        const { cell, digit } = path[path.length - 1];
        const key = cell + ':' + digit;
        if (!byGuardian.has(key)) byGuardian.set(key, []);
        byGuardian.get(key).push(path);
      }
      const routes = [...byGuardian.values()];
      if (!routes.length) return [];
      return routeChoices(routes).map(paths => ({
        ...witness, paths,
      }));
    });
  }

  function appendType9ProofOptions(container, record, candidates, core, selectedIndex, onSelect) {
    const proofs = type9Proofs(record);
    if (proofs.length < 2) return;
    const choices = document.createElement('ul');
    choices.className = 'chain-list';
    for (const [proofIndex] of proofs.entries()) {
      const choice = document.createElement('li');
      const route = document.createElement('button');
      route.type = 'button';
      route.className = 'chain-result';
      const selected = selectedIndex === proofIndex;
      route.classList.toggle('selected', selected);
      route.setAttribute('aria-pressed', String(selected));
      route.textContent = type9Step(record, candidates, core, proofIndex).desc;
      route.addEventListener('click', () => onSelect(proofIndex));
      choice.appendChild(route);
      choices.appendChild(choice);
    }
    container.appendChild(choices);
  }

  function type9Step(record, candidates, core, proofIndex = 0) {
    const originalRecord = record;
    const proof = type9Proofs(record)[proofIndex];
    if (proof?.ringPaths) record = { ...record, ringPaths: proof.ringPaths };
    else if (proof) record = {
      ...record,
      witnesses: [proof],
      eliminations: record.eliminations.filter(item => item.cell === proof.cell && item.digit === proof.digit),
    };
    const guardians = record.guardianGroups || record.guardians;
    const groups = guardians.map(group => '(' + group.digit + ')' + core.cellGroupName(group.cells));
    const reverseGroups = record.reverseGroups || [];
    const paths = record.ring ? record.ringPaths.flat()
      : record.twoWay ? record.twoWayPaths.flat().filter(Boolean)
        : reverseGroups.length ? reverseGroups.map(group => group.path)
          : record.witnesses.flatMap(item => item.paths || []);
    const strong = new Map();
    const weak = new Map();
    const alsByKey = new Map();
    for (const [pathIndex, path] of paths.entries()) for (let index = 1; index < path.length; index += 1) {
      const left = path[index - 1];
      const right = path[index];
      const startGroup = !record.ring && !record.twoWay ? reverseGroups[pathIndex] : null;
      const startCells = startGroup && index === 1 ? startGroup.cells : left.cells || [left.cell];
      const endGroup = startGroup && index === path.length - 1
        ? guardians.find(group => group.digit === right.digit && group.cells.includes(right.cell))
        : null;
      const endCells = endGroup ? endGroup.cells : right.cells || [right.cell];
      const key = [startCells.join(',') + ':' + left.digit, endCells.join(',') + ':' + right.digit].sort().join('|');
      if (right.als) {
        const { cells, digits } = right.als;
        const uniqueID = 'uniqueness-type-9:' + cells.join(',') + ':' + digits.join(',');
        alsByKey.set(uniqueID, { uniqueID, alsAllCells: cells, alsDigits: digits });
      } else if (right.on) strong.set(key, {
        activeCells: startCells, linkedCells: endCells,
        startingDigits: [left.digit], linkDigits: [right.digit],
        linkType: right.linkType ?? (left.cell === right.cell ? 4 : 0),
      });
      else weak.set(key, {
        leftCells: startCells, rightCells: endCells, digit: left.digit, toDigit: right.digit,
      });
    }
    for (const witness of record.externalForcing ? record.witnesses : []) {
      if (!witness.directGuardians?.length) continue;
      weak.set('guardian:' + witness.cell + ':' + witness.digit, {
        leftCells: [witness.cell], rightCells: witness.directGuardians, digit: witness.digit,
      });
    }
    const label = item => '(' + (item.digits || [item.digit]).join('') + ')' + core.cellGroupName(item.cells || [item.cell]);
    const constructionLabel = construction => construction?.kind === 'almost-fish'
      ? '[' + core.sectorGroupName(construction.fish?.baseSectors || []) + '/'
        + core.sectorGroupName(construction.fish?.coverSectors || []) + ']'
      : construction?.kind === 'chromatic-type-3' ? 'Chromatic T3' : null;
    const formatPath = ([first, ...rest]) => {
      let chain = label(first);
      for (let index = 0; index < rest.length; index += 1) {
        const item = rest[index];
        const als = rest[index + 1]?.als;
        if (item.on && constructionLabel(item.xorConstruction)) {
          chain += ' = ' + constructionLabel(item.xorConstruction) + ' ' + label(item);
        } else if (als) {
          const locked = als.digits.filter(digit => digit !== item.digit);
          chain += ' - (' + item.digit + '=' + locked.join('') + ')' + core.cellGroupName(als.cells);
          index += 1;
        } else {
          chain += (item.on ? ' = ' : ' - ') + label(item);
        }
      }
      return chain;
    };
    const trace = record.ring
      ? record.ringPaths.map(direction => '[' + direction.map(formatPath).join(' and ') + ']').join(' and ')
      : record.externalForcing
      ? record.witnesses.map(witness => {
        if (!witness.directGuardians?.length) return witness.paths.map(formatPath).join(' / ');
        const start = label(witness);
        const direct = label({ digit: witness.digit, cells: witness.directGuardians });
        const routesByGuardian = new Map();
        for (const path of witness.paths) {
          const guardian = label(path[path.length - 1]);
          if (!routesByGuardian.has(guardian)) routesByGuardian.set(guardian, new Set());
          routesByGuardian.get(guardian).add(formatPath(path));
        }
        const chains = [...routesByGuardian.values()].map(routes =>
          routes.size === 1 ? [...routes][0] : '(' + [...routes].join(' or ') + ')');
        return 'assume ' + start + ' gives [' + [
          start + ' - ' + direct,
          ...chains,
        ].join(' and ') + '], turning both guardians off';
      }).join('; ')
      : reverseGroups.length
      ? [...reverseGroups.reduce((map, group) => {
        const suffix = group.path.slice(1)
          .map(item => `${item.cell}:${item.digit}:${item.on ? 1 : 0}`).join(',');
        const key = `${group.digit}|${suffix}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(group);
        return map;
      }, new Map()).values()].map(groupsForSuffix => {
        const [{ path, digit }] = groupsForSuffix;
        const [, ...rest] = path;
        const starts = groupsForSuffix.map(group => core.cellGroupName(group.cells));
        const startGroup = starts.length > 1 ? '(' + starts.join(' or ') + ')' : starts[0];
        return '(' + digit + ')' + startGroup
          + rest.map((item, index) => {
            const endGroup = index === rest.length - 1
              ? guardians.find(group => group.digit === item.digit && group.cells.includes(item.cell))
              : null;
            return (item.on ? ' = ' : ' - ') + '(' + item.digit + ')'
              + (endGroup ? core.cellGroupName(endGroup.cells) : core.cellName(item.cell));
          }).join('');
      }).join(' / ')
      : paths.map(formatPath).join(' / ');
    const removals = core.formatRemovals(record.eliminations);
    const alsRecords = [...alsByKey.values()];
    return {
      tech: record.tech, name: record.classification, structureName: record.classification,
      desc: record.classification + ': (' + record.digits.join('') + ') ' + (record.guardianGroups ? '' : record.extended ? 'eUR ' : 'UR ')
        + core.cellGroupName(record.cells)
          + (record.givenCells?.length ? '; original givens ' + core.cellGroupName(record.givenCells) : '')
        + '; ' + groups.join(' or ') + (trace ? '; ' + trace : '')
        + (record.ring ? ' => ' + groups.join(' and ') + ' true' + (removals ? '; ' + removals : '')
          : record.twoWay ? ' => both guardian starts false' + (removals ? '; ' + removals : '')
          : ' => ' + removals),
      elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
      at: [...new Set([
        ...record.cells,
        ...reverseGroups.flatMap(group => group.cells),
        ...paths.flatMap(path => path.flatMap(item => item.cells || [item.cell])),
        ...alsRecords.flatMap(als => als.alsAllCells),
      ])],
      vertices: record.cells, digits: record.digits,
      alsRecord: alsRecords[0] || null,
      alsRecords,
      externalGuardAtoms: guardians.flatMap(group => group.cells.map(cell => cell + ':' + group.digit)),
      uniquenessStrongLinks: [...strong.values()],
      uniquenessRccLinks: [...weak.values()],
      uniquenessRecord: originalRecord,
      type9ProofIndex: proof ? proofIndex : null,
    };
  }

  function type8ForcingProof(record, core) {
    if (!record.forcingPlacements || record.guardianPair) return null;
    const { externalCell: root, externalDigit: digit } = record;
    const roots = record.externalCells || [root];
    const atom = cell => '(' + digit + ')' + (cell === root && roots.length > 1
      ? core.cellGroupName(roots) : core.cellName(cell));
    const paths = new Map([[root, atom(root)]]);
    const extended = new Set();
    const branches = [];
    const strong = [];
    const weak = [];
    const off = new Set(record.breakerCells || []);
    if (!record.forcingPlacements.length && off.size) {
      const remaining = new Set([...off].filter(cell => roots.every(source => core.peersOf(source).includes(cell))));
      while (remaining.size) {
        const [cell] = remaining;
        const box = core.BOXES.find(unit => unit.includes(cell));
        const lines = [core.ROWS[Math.floor(cell / 9)], core.COLS[cell % 9]];
        const [group] = lines.map(line => line.filter(other => remaining.has(other) && box.includes(other)))
          .sort((a, b) => b.length - a.length);
        for (const other of group) remaining.delete(other);
        weak.push({ leftCells: roots, rightCells: group, digit, forcing: true });
        branches.push(atom(root) + ' - (' + digit + ')' + core.cellGroupName(group));
        extended.add(root);
      }
    }
    for (const placement of record.forcingPlacements) {
      const blockers = placement.blockers.map(item => item.cell);
      strong.push({
        activeCells: blockers, linkedCells: [placement.cell],
        startingDigits: [digit], linkDigits: [digit], forcing: true,
      });
      for (const { cell, source } of placement.blockers) {
        off.add(cell);
        extended.add(source);
        weak.push({ leftCells: source === root ? roots : [source], rightCells: [cell], digit, forcing: true });
      }
      if (blockers.length === 1) {
        const [{ source, cell }] = placement.blockers;
        paths.set(placement.cell, (paths.get(source) || atom(source))
          + ' - ' + atom(cell) + '=' + core.cellName(placement.cell));
      } else {
        for (const { source, cell } of placement.blockers) {
          branches.push((paths.get(source) || atom(source)) + ' - ' + atom(cell));
        }
        paths.set(placement.cell, '(' + digit + ')' + core.cellGroupName(blockers) + '=' + core.cellName(placement.cell));
      }
    }
    const chains = [...branches, ...[...paths].filter(([cell]) => !extended.has(cell)).map(([, text]) => text)];
    return {
      text: chains.join(', '), strong, weak,
      onAtoms: [...new Set([...roots, ...paths.keys()])].map(cell => cell + ':' + digit),
      offAtoms: [...new Set([...off].map(cell => cell + ':' + digit)
        .concat((record.guardianAtoms || []).map(item => item.cell + ':' + item.digit)))],
      cells: [...new Set([...roots, ...paths.keys(), ...off, ...(record.guardianAtoms || []).map(item => item.cell)])],
    };
  }

  function groupDoubleGuardianTrades(records) {
    const groups = new Map();
    for (const record of records) {
      const key = JSON.stringify([record.cells.slice().sort((a, b) => a - b),
        record.digits.slice().sort((a, b) => a - b)]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    }
    return [...groups.values()].map(proofs => {
      if (proofs.length === 1) return proofs[0];
      const eliminations = [...new Map(proofs.flatMap(proof => proof.eliminations)
        .map(atom => [`${atom.cell}:${atom.digit}`, atom])).values()];
      return { ...proofs[0], doubleGuardianProofs: proofs, eliminations };
    });
  }

  function tupleBranchFacts(record, branch, core) {
    const { orange, red, branchProof: { overlap } } = record.tuplePincer;
    const names = cells => cells.map(core.cellName).join(', ') || 'none';
    const digits = mask => core.DIGITS.filter(digit => mask & (1 << digit));
    const houseName = index => `${'rcb'[Math.floor(index / 9)]}${index % 9 + 1}`;
    const marks = (cells, masks) => cells.map((cell, i) =>
      `${core.cellName(cell)}={${digits(masks[i]).join(',')}}`).join(', ');
    function shortage(cells, masks) {
      let best;
      for (let subset = 1; subset < 1 << cells.length; subset++) {
        const seats = cells.filter((_, i) => subset & (1 << i));
        if (best && seats.length >= best.seats.length) continue;
        const options = digits(masks.reduce((union, mask, i) => subset & (1 << i) ? union | mask : union, 0));
        if (options.length < seats.length) best = { seats, options };
      }
      return best ? `${names(best.seats)} need ${best.seats.length} distinct digit${best.seats.length === 1 ? '' : 's'} and have ${best.options.length ? '{' + best.options.join(',') + '}' : 'none'}` : '';
    }
    const counts = record.digits.map(digit => {
      const inOrange = orange.filter(cell => branch.tuple[cell] === digit);
      const inRed = red.filter(cell => branch.tuple[cell] === digit);
      const inOverlap = overlap.filter(cell => branch.tuple[cell] === digit);
      return `${digit}: orange ${inOrange.length} at ${names(inOrange)} · red ${inRed.length} at ${names(inRed)} · intersection ${inOverlap.length} at ${names(inOverlap)}`;
    });
    const steps = branch.steps.flatMap(step => step.removals.flatMap(({ cell, removed }) =>
      digits(removed).map(digit => {
        const index = step.cells.indexOf(cell);
        const otherCells = step.cells.filter((_, i) => i !== index);
        const otherMasks = step.masks.filter((_, i) => i !== index).map(mask => mask & ~(1 << digit));
        return `Pass ${step.sweep + 1} · ${houseName(step.house)} · ${core.cellName(cell)}<>${digit}. With ${digit} in that cell, ${shortage(otherCells, otherMasks)}.`;
      })));
    const failure = branch.failure;
    if (failure?.digit) {
      steps.push(`Digit ${failure.digit} has no placement left across its rows, columns and boxes.`);
      for (const placement of failure.placements) {
        const blocked = placement.filter(cell => branch.tuple[cell]);
        steps.push(`Placement ${names(placement)} conflicts at ${blocked.map(cell =>
          `${core.cellName(cell)}=${branch.tuple[cell]}`).join(', ')}.`);
      }
    } else if (failure?.empty !== undefined) {
      steps.push(`Pass ${failure.sweep + 1} closes the branch. ${core.cellName(failure.empty)} has no digit left.`);
    } else if (failure?.house !== undefined) {
      steps.push(`Pass ${failure.sweep + 1} closes the branch in ${houseName(failure.house)}. ${shortage(failure.cells, failure.masks)}.`);
    }
    const support = branch.support && record.eliminations.map(({ cell }) =>
      `${core.cellName(cell)}={${digits(branch.support[cell]).join(',')}}`).join(', ');
    const initialCells = branch.initial && core.DIGITS.flatMap(row =>
      Array.from({ length: 9 }, (_, col) => (row - 1) * 9 + col).filter(cell => !branch.tuple[cell]));
    return { counts, steps, support, initial: initialCells && marks(initialCells, initialCells.map(cell => branch.initial[cell])) };
  }

  function appendTupleProof(parent, record, core, documentRef = document) {
    const proof = record.tuplePincer.branchProof;
    const make = (tag, text) => {
      const element = documentRef.createElement(tag);
      if (text) element.textContent = text;
      return element;
    };
    const panel = make('details');
    panel.className = 'tuple-branch-proof';
    panel.appendChild(make('summary', 'Orange/red counts and branch proof'));
    parent.appendChild(panel);
    if (!proof.branches) {
      panel.appendChild(make('p', 'This result exceeds the branch display limit. No partial trace is shown.'));
      return;
    }
    const classes = ['Neither swap available', 'Purple only', 'Grey only', 'Both swaps available'];
    const survivors = proof.branches.filter(branch => branch.passed);
    panel.appendChild(make('p', `${proof.branches.length} count-compatible tuple placements are partitioned by exchange availability. ${survivors.filter(branch => branch.category === 0).length} satisfy the explicit row/column/box seat constraints with neither swap available. A completed branch with an available swap is excluded by the uniqueness premise.`));
    panel.appendChild(make('p', `Count rule: orange ${core.cellGroupName(record.tuplePincer.orange)} and red ${core.cellGroupName(record.tuplePincer.red)} share ${core.cellGroupName(proof.overlap)}. For each tuple digit, the displayed branch has either two orange copies and zero red copies when it occupies the shared intersection, or one orange copy and two red copies otherwise. The count rule supplies the branch; the seat trace below supplies every remaining closure.`));
    const controls = make('ul');
    for (const { cell, digit } of record.eliminations) {
      const counts = classes.slice(0, 3).map((_, category) => survivors.filter(branch =>
        branch.category === category && (branch.support[cell] & (1 << digit))).length);
      const [neither, purple, grey] = counts;
      controls.appendChild(make('li', `(${digit})${core.cellName(cell)} · neither ${neither}, purple only ${purple}, grey only ${grey} → ${core.cellName(cell)}<>${digit}`));
    }
    panel.appendChild(controls);
    for (const [category, label] of classes.entries()) {
      const branches = proof.branches.filter(branch => branch.category === category);
      if (!branches.length) continue;
      const group = make('details');
      group.appendChild(make('summary', `${label} · ${branches.filter(branch => branch.passed).length} pass / ${branches.length} branches`));
      panel.appendChild(group);
      for (const [index, branch] of branches.entries()) {
        const details = make('details');
        const failure = branch.failure;
        const status = branch.passed ? 'passes seat checks'
          : failure?.digit ? `no placement for ${failure.digit}`
            : failure?.empty !== undefined ? `${core.cellName(failure.empty)} has no digit left`
              : `no assignment in ${'rcb'[Math.floor(failure.house / 9)]}${failure.house % 9 + 1}`;
        details.appendChild(make('summary', `Branch ${index + 1} · ${status}`));
        details.addEventListener('toggle', () => {
          if (!details.open || details.children.length > 1) return;
          const facts = tupleBranchFacts(record, branch, core);
          for (const line of facts.counts) details.appendChild(make('p', line));
          const tuple = branch.tuple.flatMap((digit, cell) => digit ? [`${core.cellName(cell)}=${digit}`] : []);
          details.appendChild(make('p', `Tuple placements · ${tuple.join(', ')}`));
          if (facts.initial) details.appendChild(make('p', `Remaining digit seats before the row/column/box checks · ${facts.initial}`));
          const steps = make('ol');
          for (const line of facts.steps) steps.appendChild(make('li', line));
          if (facts.steps.length) details.appendChild(steps);
          if (facts.support) details.appendChild(make('p', `Target seats left after the displayed checks · ${facts.support}`));
        });
        group.appendChild(details);
      }
    }
  }

  function doubleGuardianStep(record, candidates, core) {
    if (record.doubleGuardianProofs) {
      const steps = record.doubleGuardianProofs.map(proof => doubleGuardianStep(proof, candidates, core));
      const previews = steps.map(step => step.doubleGuardianPreview);
      const descriptions = steps.map(step => step.desc.slice(record.classification.length + 2).replace(' => ', ' gives '));
      return {
        ...steps[0],
        desc: `${record.classification}: ${descriptions.map(text => `[${text}]`).join(' + ')} => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: [...new Set(steps.flatMap(step => step.at))],
        externalGuardAtoms: [...new Set(steps.flatMap(step => step.externalGuardAtoms))],
        guardianSeatPreview: {
          groups: record.doubleGuardianProofs.map((proof, index) => ({
            trade: proof.cells,
            orange: previews[index].orangeCells,
            red: previews[index].guardianCells,
          })),
          legend: 'A, B, … identify each count. T = exchange, O = orange count region, R = red guardian seats.',
          letters: true,
        },
        doubleGuardianPreview: {
          orangeCells: [...new Set(previews.flatMap(preview => preview.orangeCells))],
          guardianCells: [...new Set(previews.flatMap(preview => preview.guardianCells))],
          orangeAtoms: [...new Set(previews.flatMap(preview => preview.orangeAtoms))],
          escapeAtoms: [...new Set(previews.flatMap(preview => preview.escapeAtom ? [preview.escapeAtom] : []))],
          countLabel: '',
        },
        uniquenessRecord: record,
      };
    }
    if (record.countClasses) {
      const { intersection, orange, rowArm, boxArm, swaps, branches } = record.countClasses;
      const red = [...rowArm, ...boxArm];
      const atoms = (role, seats) => [...new Set(branches.flatMap(branch =>
        seats.map((seat, i) => seat + ':' + branch[role][i])))];
      const classes = new Map();
      for (const branch of branches) {
        const key = branch.tuple.slice().sort().join('');
        if (!classes.has(key)) classes.set(key, new Set());
        classes.get(key).add(swaps[branch.swap].seats.length);
      }
      const cases = [...classes].map(([tuple, sizes]) =>
        '{' + tuple.split('').join(',') + '} → ' + [...sizes].sort((a, b) => a - b).join('/') + '-cell swap');
      const { cell, digit } = record.eliminations[0];
      return {
        tech: record.tech, name: record.classification, structureName: record.classification,
        desc: record.classification + ': candidate (' + digit + ')' + core.cellName(cell) + ' is impossible: '
          + '; orange ' + core.cellGroupName(orange) + ' takes 2 copies of each digit in '
          + core.cellGroupName(intersection) + ' and 1 of each other digit; red '
          + core.cellGroupName(rowArm) + ' and ' + core.cellGroupName(boxArm)
          + ' each take the complement to 2; ' + cases.join('; ')
          + ' => ' + core.formatRemovals(record.eliminations),
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells, vertices: record.cells, digits: record.digits,
        externalGuardAtoms: atoms('red', red),
        doubleGuardianPreview: { orangeCells: orange, guardianCells: red, orangeAtoms: atoms('orange', orange), countLabel: '' },
        guardianSeatPreview: {
          groups: swaps.map(({ seats }, index) => ({ trade: seats, label: `Exchange ${index + 1}` })),
          legend: 'Purple shading marks exchange cells. Orange marks counted seats. Red marks Guardian seats. Stripes mark shared regions.',
        },
        uniquenessRecord: record,
      };
    }
    if (record.layered) {
      const { trade, proof } = record.layered;
      const mark = ({ cell, digit }) => `(${digit})${core.cellName(cell)}`;
      const previews = trade.map(count => doubleGuardianStep(count, candidates, core));
      const describe = index => {
        const { cells, digits, doubleGuardian } = trade[index];
        const { branches, orangeCount, orangeCells, escape } = doubleGuardian;
        const counts = [...new Set(branches.map(branch => `${orangeCount}×${branch.orangeDigit ?? branch.digit}`))];
        const scope = `orange ${core.cellGroupName(orangeCells)}: ${counts.join(' or ')}`;
        return `(${digits.join('')}) ${core.cellGroupName(cells)} [${scope}${escape ? '; escape ' + mark(escape) : ''}]`;
      };
      const role = (index, atom) => {
        const step = previews[index];
        const key = `${atom.cell}:${atom.digit}`;
        if (step.externalGuardAtoms.includes(key)) return 'red ';
        if (step.doubleGuardianPreview.orangeAtoms.includes(key)) return 'orange ';
        return step.doubleGuardianPreview.escapeAtom === key ? 'escape ' : '';
      };
      let explanation;
      if (proof.generic) {
        const labels = index => String.fromCharCode(65 + index);
        const witnessText = witness => witness.map(way =>
          way.atoms.map(atom => mark(atom)).join(' & ')).join(' ; ');
        const omitted = proof.generic.omittedWitnesses.map((witness, index) =>
          `without ${labels(index)}: ${witnessText(witness)}`).join(' | ');
        const sharedOrange = proof.generic.sharedOrange?.length
          ? `; shared orange ${proof.generic.sharedOrange.map(cells => core.cellGroupName(cells)).join(' & ')}`
          : '';
        const sharedRed = proof.generic.sharedRed?.length
          ? `; shared red ${core.cellGroupName(proof.generic.sharedRed)}`
          : '';
        explanation = `${proof.generic.requiredCount}-construct count closure; ${trade.map((_, i) => `${labels(i)} ${describe(i)}`).join('; ')}; `
          + `all ${proof.generic.requiredCount} have no compatible placement, while every omitted-one subset has a witness (${omitted})`
          + sharedOrange + sharedRed;
      } else if (proof.threeLayers) {
        const { split, shared, premises, forced, closing } = proof.threeLayers;
        const label = index => String.fromCharCode(65 + index);
        const seat = (indices, atom) => (indices.map(index => role(index, atom)).find(Boolean) || '') + mark(atom);
        const layers = split.map((indices, i) => `layer ${i + 1} ${indices.map(label).join('+')}`);
        const counts = trade.map((_, i) => `${label(i)} ${describe(i)}`);
        const joined = [...new Set(split[0].concat(split[1]))];
        const sharedLayers = split.flatMap((indices, index) => indices.includes(shared) ? [index + 1] : []);
        explanation = `${layers.join(', ')} (layers ${sharedLayers.join('+')} share count ${label(shared)}); ${counts.join('; ')}; `
          + `layers 1+2 require ${premises.map(atom => seat(joined, atom)).join(' & ')} and `
          + `(${closing.map(atom => seat(joined, atom)).join(' or ')}); `
          + `layer 3 then requires ${seat(split[2], forced)}, blocking all those alternatives`;
      } else if (proof.seatChoices) {
        const { split, cover, choices } = proof.seatChoices;
        const seat = (side, atom) => {
          const seatRole = split[side].map(index => role(index, atom)).find(Boolean);
          return (seatRole || '') + mark(atom);
        };
        const layers = split.map((indices, side) => {
          const alternatives = choices[side].map(choice =>
            '(' + choice.map(index => seat(side, cover[index][side])).join(' & ') + ')');
          return `layer ${side + 1} ${indices.map(describe).join(' + ')} requires ${alternatives.join(' or ')}`;
        });
        explanation = layers.join('; ') + '; clashes: ' + cover.map(([left, right]) =>
          `${mark(left)} vs ${mark(right)}`).join(', ');
      } else {
        const layers = proof.links.map(({ source, target, premise, forced }, index) =>
          `layer ${index + 1} ${describe(source)} + ${describe(target)} forces ${role(target, forced)}${mark(forced)} via ${role(source, premise)}${mark(premise)}`);
        const [left, right] = proof.links.map(link => mark(link.forced));
        explanation = `${layers.join('; ')}; ${left} conflicts with ${right}`;
      }
      return {
        tech: record.tech, name: record.classification, structureName: record.classification,
        desc: `${record.classification}: with ${mark(proof.candidate)}, ${explanation} => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells, vertices: record.cells, digits: record.digits,
        externalGuardAtoms: [...new Set(previews.flatMap(step => step.externalGuardAtoms))],
        doubleGuardianPreview: {
          orangeCells: [...new Set(previews.flatMap(step => step.doubleGuardianPreview.orangeCells))],
          guardianCells: [...new Set(previews.flatMap(step => step.doubleGuardianPreview.guardianCells))],
          orangeAtoms: [...new Set(previews.flatMap(step => step.doubleGuardianPreview.orangeAtoms))],
          countLabel: '',
        },
        guardianSeatPreview: {
          groups: trade.map(({ cells }, index) => ({
            trade: cells,
            orange: previews[index].doubleGuardianPreview.orangeCells,
            red: previews[index].doubleGuardianPreview.guardianCells,
          })),
        },
        uniquenessRecord: record,
      };
    }
    if (record.guardianSeats) {
      const { swaps, houseSeats } = record.guardianSeats;
      const larger = swaps.filter(({ seats }) => seats.length > 4).map(({ seats, a }) =>
        `(${[...new Set(a)].sort().join('')}) ${core.cellGroupName(seats)}`);
      const { cell, digit } = record.eliminations[0];
      return {
        tech: record.tech, name: record.classification, structureName: record.classification,
        desc: `${record.classification}: ${swaps.length} certified exchanges, larger trades ${larger.join(' + ')}; candidate (${digit})${core.cellName(cell)} is impossible: `
          + `every compatible branch forces a certified swap or a house contradiction => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells, vertices: record.cells, digits: record.digits,
        guardianSeatPreview: {
          groups: swaps.map(({ seats }) => ({ trade: seats })),
          houseSeats: houseSeats || [],
          legend: 'Exchange cells are shown with purple shading. Blue outlines show ordinary matching removals under the trial. This is not an orange/red Guardian count proof.',
        },
        uniquenessRecord: record,
      };
    }
    if (record.tuplePincer) {
      const { purple, grey, pair, orange, red, remainingHouseMatches, third, checks, countSeats } = record.tuplePincer;
      const atoms = role => [...new Set((countSeats || []).flatMap(branch => branch.digits.flatMap(item =>
        item[role].map(cell => `${cell}:${item.digit}`))))];
      const orangeName = core.cellGroupName(orange);
      const redName = core.cellGroupName(red);
      const eliminatedCandidates = record.eliminations.map(({ cell, digit }) => `(${digit})${core.cellName(cell)}`);
      const condition = eliminatedCandidates.length === 1 ? `for ${eliminatedCandidates[0]}` : `for the six candidate values (${eliminatedCandidates.join(', ')}), each absent from the neither-swap support`;
      const house = index => `${'rcb'[Math.floor(index / 9)]}${index % 9 + 1}`;
      const extraTrade = third ? ` + third (${third.digits.join('')}) ${core.cellGroupName(third.cells)}` : '';
      const matching = checks?.length
        ? `then verify the remaining digit seats in ${checks.map(group => group.map(house).join('+')).join(' and ')}; `
        : remainingHouseMatches ? 'then verify the remaining digit seats by row, column and box; ' : '';
      const reason = third ? 'every pair of exchange prohibitions leaves a compatible placement; all three leave none'
        : 'either swap alone is avoidable, but every compatible tuple placement allows at least one swap';
      return {
        tech: record.tech, name: record.classification, structureName: record.classification,
        desc: `${record.classification}: purple (${pair.join('')}) ${core.cellGroupName(purple)} + grey (${record.digits.join('')}) ${core.cellGroupName(grey)}${extraTrade}; `
          + `orange ${orangeName} takes 2 copies or 1 copy with 2 red copies in ${redName}; `
          + `${matching}${condition}: ${reason} => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells, vertices: record.cells, digits: record.digits,
        externalGuardAtoms: atoms('red'),
        doubleGuardianPreview: {
          orangeCells: orange, guardianCells: red, orangeAtoms: atoms('orange'), countLabel: '',
        },
        guardianSeatPreview: {
          groups: [{ trade: purple }, { trade: grey }, ...(third ? [{ trade: third.cells }] : [])],
          legend: 'Purple marks the first tuple exchange; grey marks the second tuple exchange.' + (third ? ' A third colour marks the third exchange.' : '')
            + (countSeats ? ' · Coloured candidates are exact seats from the retained count branches.'
              : ' · Orange and red show the shared pincer count regions.'),
        },
        uniquenessRecord: record,
      };
    }
    if (record.entangledGuardians) {
      const { trade, proofs } = record.entangledGuardians;
      const mark = ({ cell, digit }) => `(${digit})${core.cellName(cell)}`;
      const tradeText = trade.map(({ digits, cells, doubleGuardian }) => {
        const { escape, orangeCells, orangeHouses } = doubleGuardian;
        const orange = `orange ${core.cellGroupName(orangeCells)}`;
        const detail = escape ? `escape ${mark(escape)}; ${orange}` : `${orange} (${orangeHouses.join('+')})`;
        return `(${digits.join('')}) ${core.cellGroupName(cells)} [${detail}]`;
      }).join(' + ');
      const name = ['A', 'B', 'C', 'D'];
      const reason = proofs.map(({ candidate, omissions, conflict, link, links, path, tree }) => {
        if (trade.length === 4) {
          const prefix = `candidate ${mark(candidate)} is impossible: `;
          if (tree) {
            const edges = tree.map(([left, right]) => `${name[left]}–${name[right]}`).join(', ');
            return prefix + `each three-count group fits; links ${edges} rule out every joint orange/red assignment`;
          }
          if (!links) return prefix + 'each three-count group fits, but no joint orange/red assignment fits all four';
          return prefix + links.map(({ source, target, premise, forced }) =>
            `${name[source]} requires ${mark(premise)}, therefore ${mark(forced)} is required in ${name[target]}`).join('; ')
            + `; ${mark(links[0].forced)} conflicts with ${mark(links[1].forced)}`;
        }
        if (trade.length === 3) {
          const prefix = `candidate ${mark(candidate)} is impossible: `;
          if (path) {
            const { source, middle, target, premise, forced, opposing } = path;
            const placement = forced.every(atom => atom.role === 'red')
              ? `red ${forced.map(mark).join(' and ')}`
              : forced.map(atom => `${atom.role} ${mark(atom)}`).join(' and ');
            return prefix + `${name[source]} omits ${omissions[source].join('/')} and requires red ${mark(premise)}; `
              + `${name[middle]} must omit ${path.omissions.join('/')}, therefore ${placement} is required; `
              + `${name[target]}'s red seats ${opposing.map(mark).join(' or ')} are blocked`;
          }
          if (!link) return prefix + 'each pair fits, but no joint orange/red assignment fits all three';
          return prefix + `${name[link.source]} requires ${mark(link.pivot)}; `
            + `${link.others.map((id, i) => `${name[id]} must omit ${link.omissions[i].join('/')}`).join(' and ')}; `
            + `${mark(link.forced)} conflicts with ${link.opposing.map(mark).join(' or ')}`;
        }
        return `candidate ${mark(candidate)} is impossible: omit ${omissions[0].join('/')} in first and ${omissions[1].join('/')} in second`
          + (conflict ? `; ${mark(conflict[0])} conflicts with ${mark(conflict[1])}` : '; no compatible red seats');
      }).join(' | ');
      const redAtoms = trade.flatMap(({ doubleGuardian }) => doubleGuardian.branches.flatMap(branch =>
        [...branch.lineSeats, ...branch.secondSeats, ...(branch.additionalRedSeats || [])]
          .map(cell => `${cell}:${branch.digit}`)));
      const orangeAtoms = trade.flatMap(({ doubleGuardian }) => doubleGuardian.branches.flatMap(branch =>
        branch.orangeAtoms?.length ? branch.orangeAtoms
          : (branch.orangeCells?.length ? branch.orangeCells : doubleGuardian.orangeCells)
            .filter(cell => candidates[cell]?.includes(branch.orangeDigit ?? branch.digit))
            .map(cell => `${cell}:${branch.orangeDigit ?? branch.digit}`)));
      const orangeCells = [...new Set(trade.flatMap(({ doubleGuardian }) => doubleGuardian.orangeCells))];
      const escapeProofs = trade.map(({ doubleGuardian }) => doubleGuardian).filter(proof => proof.escape);
      const guardianCells = [...new Set(redAtoms.map(atom => Number(atom.split(':')[0])))];
      return {
        tech: record.tech, name: record.classification, structureName: record.classification,
        desc: `${record.classification}: ${tradeText}; ${reason} => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells, vertices: record.cells, digits: record.digits,
        externalGuardAtoms: redAtoms,
        guardianSeatPreview: {
          groups: trade.map(item => ({
            trade: item.cells,
            orange: item.doubleGuardian.orangeCells,
            red: item.doubleGuardian.branches.flatMap(branch =>
              [...branch.lineSeats, ...branch.secondSeats, ...(branch.additionalRedSeats || [])]),
          })),
          legend: 'Each colour group is one count certificate. Purple marks its exchange; orange marks counted seats; red marks Guardian seats.',
          letters: true,
        },
        doubleGuardianPreview: { orangeCells, orangeAtoms, guardianCells, countLabel: '',
          ...(escapeProofs.length && {
            escapeAtoms: escapeProofs.map(({ escape }) => `${escape.cell}:${escape.digit}`),
          }),
        },
        uniquenessRecord: record,
      };
    }
    if (record.doubleDouble) {
      const { rectangles, pivots, escapes, digit } = record.doubleDouble;
      return {
        tech: record.tech,
        name: record.classification,
        structureName: record.classification,
        desc: `${record.classification}: (${record.digits.join('')}) ${rectangles.map(core.cellGroupName).join(' + ')}; `
          + `shared ${pivots.map(core.cellName).join(',')} unchanged; ${record.size}-cell trade ${core.cellGroupName(record.cells)}; `
          + `at least one of ${escapes.map(cell => `(${digit})${core.cellName(cell)}`).join(' and ')} must be true`
          + ` => ${core.formatRemovals(record.eliminations)}`,
        elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
        at: record.cells,
        vertices: record.cells,
        digits: record.digits,
        externalGuardAtoms: escapes.map(cell => `${cell}:${digit}`),
        doubleGuardianPreview: { orangeCells: [], guardianCells: escapes },
        uniquenessRecord: record,
      };
    }
    const { orangeHouses, orangeCells, orangeCount, crossHouses, branches, escape, sharedLineSeat, placementCover, surplus } = record.doubleGuardian;
    const sharedLine = Number.isInteger(sharedLineSeat);
    const trade = record.size >= 17 ? `${record.size}-cell trade`
      : { 4: 'UR', 6: 'six-cell trade', 8: 'eight-cell trade', 10: 'ten-cell trade', 12: 'twelve-cell trade',
        14: 'fourteen-cell trade', 16: 'sixteen-cell trade' }[record.size];
    const fullCounts = record.digits.map(digit => '2×' + digit).join(' and ');
    const explicitSeats = cells => `{${[...new Set(cells || [])].map(core.cellName).join(',')}}`;
    const proof = branches.map(({ digit, lineSeats, secondSeats, additionalRedSeats = [],
      orangeCells: digitOrange, orangeDigit, templateCount }) => {
      const outside = [core.cellGroupName(lineSeats), core.cellGroupName(secondSeats), ...additionalRedSeats.map(core.cellName)]
        .map(seats => `(${digit})${seats}`).join(' & ');
      if (escape) {
        return `omit ${digit} → ${orangeCount}×${orangeDigit} and 0×${digit} in orange ${core.cellGroupName(digitOrange)} & ${outside}`;
      }
      if (sharedLine) {
        return `omit ${digit} → ${orangeCount}×${digit} in orange ${core.cellGroupName(orangeCells)} & (${digit})${core.cellName(sharedLineSeat)}`;
      }
      const prefix = crossHouses ? `omit ${digit}${placementCover ? ` (${templateCount} digit placements)` : ''} → ` : '';
      const orange = `${orangeCount}×${digit} in orange${digitOrange?.length ? ` ${core.cellGroupName(digitOrange)}` : ''}`;
      return `${prefix}${orange} ${crossHouses ? '&' : '→'} ${outside}`;
    }).join(' or ');
    const seatSummary = branches.map(({ digit, lineSeats, secondSeats, additionalRedSeats = [], orangeCells: digitOrange }) => {
      const orangeSeats = digitOrange?.length ? digitOrange : orangeCells;
      const redSeats = [...lineSeats, ...secondSeats, ...additionalRedSeats];
      return `omit ${digit}: orange ${explicitSeats(orangeSeats)}; red ${explicitSeats(redSeats)}`;
    }).join(' | ');
    const guardianAtoms = branches.flatMap(({ digit, lineSeats, secondSeats, additionalRedSeats = [] }) =>
      [...lineSeats, ...secondSeats, ...additionalRedSeats].map(cell => `${cell}:${digit}`));
    const guardianCells = [...new Set(branches.flatMap(branch =>
      [...branch.lineSeats, ...branch.secondSeats, ...(branch.additionalRedSeats || [])]))];
    const seatAtoms = (cells, digit) => cells.filter(cell => candidates[cell]?.includes(digit))
      .map(cell => `${cell}:${digit}`);
    const orangeAtoms = branches.flatMap(branch => branch.orangeAtoms?.length ? branch.orangeAtoms
      : seatAtoms(branch.orangeCells?.length ? branch.orangeCells : orangeCells, branch.orangeDigit ?? branch.digit));
    const countProof = escape
      ? `${core.cellName(escape.cell)} must take ${escape.digit} to break the swap; orange takes one copy of the retained digit in each affected house`
      : crossHouses
      ? `each digit needs ${crossHouses.length} copies in ${crossHouses.join(',')}; an omitted digit needs ${orangeCount} in orange and ${sharedLine ? 'the shared red seat' : placementCover ? 'the required red seats' : 'both red seats'}`
      : `cannot hold ${fullCounts} together`;
    return {
      tech: record.tech,
      name: record.classification,
      structureName: record.classification,
      desc: `${record.classification}: (${record.digits.join('')}) ${trade} ${core.cellGroupName(record.cells)}; `
        + (orangeHouses ? `orange ${core.cellGroupName(orangeCells)} (${orangeHouses.join('+')}) ` : '')
        + (surplus ? `trade house compatibility excludes ${core.formatRemovals(surplus)}; ` : '')
        + `${countProof}; ${proof} => `
        + [escape ? `${core.cellName(escape.cell)}=${escape.digit}` : '',
          core.formatRemovals(record.eliminations.filter(item => item.cell !== escape?.cell))].filter(Boolean).join(', '),
      seatSummary,
      elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
      at: [...record.cells, ...guardianCells],
      vertices: record.cells,
      digits: record.digits,
      externalGuardAtoms: guardianAtoms,
      guardianSeatPreview: {
        groups: [{ trade: record.cells, orange: orangeCells, red: guardianCells }],
      },
      doubleGuardianPreview: {
        orangeCells, guardianCells,
        orangeAtoms,
        orangeCount, countLabel: branches.map(branch => orangeCount + '×' + (branch.orangeDigit ?? branch.digit)).join(' or '),
        escapeAtom: escape ? `${escape.cell}:${escape.digit}` : null,
      },
      uniquenessRecord: record,
    };
  }

  function hiddenRectangleLockText(houseLocks, core, showDigits = false) {
    return [...houseLocks].sort((a, b) => a.seats[0] - b.seats[0] || a.seats[1] - b.seats[1])
      .map(lock => (showDigits ? `(${lock.digit})` : '')
        + `{${core.cellGroupName(lock.seats)}}`).join(', ');
  }

  function hiddenFishProofText({ lockedDigit, houseLocks, fishSeats, fishTrial }, core) {
    const locks = hiddenRectangleLockText(houseLocks, core);
    return fishTrial
      ? `(${lockedDigit}) restricted fish · locks ${locks} · assuming `
        + fishTrial.map(cell => `${core.cellName(cell)}=${lockedDigit}`).join(' → ')
        + ' completes the swappable trade'
      : `(${lockedDigit}) restricted fish · locks ${locks} · `
        + fishSeats.map(seats => `{${core.cellGroupName(seats)}}`).join(' / ')
        + ` · ${core.cellGroupName(fishSeats[0])} on would complete the swappable trade`;
  }

  const hiddenType3Names = { ahs: 'AHS', xz: 'AHS-XZ', xy: 'AHS-XY', chain: 'AHS-Chain' };

  function hiddenRectangleStep(record, candidates, core) {
    if (record.ahsLocks) {
      const { cells, digits, ahsLocks, ahsRecords, mode, eliminations } = record;
      const [{ cell, digit }] = eliminations;
      const locks = ahsLocks.map(({ node, hole }) =>
        `(${node.ahsDigits.join('')})${core.cellGroupName(node.ahsAllCells)} off at ${core.cellName(hole)}`).join(' → ');
      const label = `${record.classification} · ${hiddenType3Names[mode]}`;
      return {
        tech: record.tech, name: label, structureName: record.classification,
        desc: `${label}: (${digits.join('')}) ${core.cellGroupName(cells)} · `
          + `assuming ${core.cellName(cell)}=${digit} spends each spare seat · ${locks} `
          + `=> ${core.formatRemovals(eliminations)}`,
        at: [...new Set([...cells, ...ahsRecords.flatMap(node => node.ahsAllCells)])],
        vertices: cells, digits, ahsRecord: ahsRecords[0], ahsRecords,
        elim: { items: core.eliminationItems({ items: eliminations }, candidates) },
        uniquenessRecord: record,
      };
    }
    const { cells, digits, lockedDigit, guardianDigit, guardianCells, guardianGroups, houseLocks,
      internalProof, fishSeats } = record;
    const fishProofs = record.fishProofs || (fishSeats ? [record] : []);
    const links = new Map((fishProofs.length ? fishProofs : [record]).flatMap(support =>
      support.houseLocks.map(lock => {
        const digit = lock.digit ?? support.lockedDigit;
        return [lock.seats.join(',') + ':' + digit, { ...lock, digit }];
      })));
    const locks = hiddenRectangleLockText([...links.values()], core, record.type === 'hidden-rectangle-7');
    const trial = record.eliminations[0];
    const ahsRecords = record.ahsRecords || (record.ahsRecord ? [record.ahsRecord] : []);
    const ahsText = ahsRecords.map(node =>
      `(${node.ahsDigits.join('')})${core.cellGroupName(node.ahsAllCells)}`);
    const proof = record.type === 'hidden-rectangle-8' || record.type === 'hidden-rectangle-9'
      ? `assuming ${core.cellName(trial.cell)}=${trial.digit} tightens AHS ${ahsText[0]}`
        + (record.type === 'hidden-rectangle-9' ? ` · ${core.cellName(record.ahsBridge)} links to AHS ${ahsText[1]}` : '') + ' · '
        + `(${guardianDigit}) confined to ${core.cellGroupName(record.ahsForcedSeats)} · `
        + `external guardians (${guardianDigit}) ${core.cellGroupName(guardianCells)} off · swappable trade in ${locks}`
      : fishProofs.length
      ? fishProofs.map(support => hiddenFishProofText(support, core)).join(' | ')
      : record.type === 'hidden-rectangle-4'
      ? `(${lockedDigit}) strong link in ${locks} · bivalue `
        + core.cellGroupName(cells.filter(cell => !houseLocks[0].seats.includes(cell)))
        + ` · ${guardianDigit} at either linked cell gives a swappable trade`
      : internalProof
      ? (record.type === 'hidden-rectangle-7' ? `locks ${locks}` : `(${lockedDigit}) locked in ${locks}`)
        + (internalProof.bivalueCells.length
          ? ` · bivalue ${core.cellGroupName(internalProof.bivalueCells)}` : '')
        + ' · assuming ' + internalProof.placements.map(({ cell, digit }) => `${core.cellName(cell)}=${digit}`).join(' → ')
        + ' gives a swappable trade'
      : `external guardians (${guardianDigit}) ${guardianGroups.map(group => core.cellGroupName(group)).join(' / ')} · `
        + `all guardians off forces both digits into ${locks}, allowing a swap`;
    return {
      tech: record.tech, name: record.classification, structureName: record.classification,
      desc: `${record.classification}: (${digits.join('')}) ${core.cellGroupName(cells)} · `
        + `${proof} => ${core.formatRemovals(record.eliminations)}`,
      at: [...new Set([...cells, ...guardianCells, ...ahsRecords.flatMap(node => node.ahsAllCells)])], vertices: cells, digits,
      elim: { items: core.eliminationItems({ items: record.eliminations }, candidates) },
      ahsRecord: record.ahsRecord,
      ahsRecords,
      externalGuardAtoms: guardianCells.map(cell => `${cell}:${guardianDigit}`),
      uniquenessStrongLinks: [...links.values()].map(({ seats: [left, right], digit }) => ({
        activeCells: [left], linkedCells: [right],
        startingDigits: [digit], linkDigits: [digit], linkType: 0,
      })),
      uniquenessRccLinks: (record.ahsGuardians || []).filter(cell =>
        record.ahsForcedSeats.every(seat => core.peersOf(seat).includes(cell))).map(cell => ({
        leftCells: record.ahsForcedSeats, rightCells: [cell], digit: guardianDigit, forcing: true,
      })),
      uniquenessRecord: record,
    };
  }

  function isHiddenRectangle(type) {
    return String(type).startsWith('hidden-rectangle-');
  }

  function create({ elements, state, actions, core }) {
    const hiddenRectangleReports = new Map();
    const avoidableRectangleReports = new Map();
    let proofSnapshots = new WeakMap();
    let reportEpoch = 0;
    let boardKey = JSON.stringify(state.originalGivens || []);
    const uccResults = document.getElementById('uccResults');
    const uccEmpty = 'No Uniqueness Clue Cover search has been run.';
    const ordinaryReportKeys = [
      'report', 'type2Report', 'type3Report', 'type3XzReport', 'type3XyReport',
      'type3ChainReport', 'type4Report', 'type6Report', 'type7Report', 'type8Report', 'type9Report',
    ];
    const extendedReportKeys = [
      'extendedType1Report', 'extendedType2Report', 'extendedType3Report', 'extendedType3XzReport',
      'extendedType3XyReport', 'extendedType3ChainReport', 'extendedType4Report', 'extendedType6Report',
      'extendedType7Report', 'extendedType8Report', 'extendedType9Report',
    ];

    function resetRectangleReports() {
      reportEpoch += 1;
      boardKey = JSON.stringify(state.originalGivens || []);
      if (uccResults) uccResults.textContent = uccEmpty;
      if (state.activeStep?.tech === 'uniqueness-clue-cover') state.activeStep = null;
      if (proofSnapshots.has(state.activeStep?.uniquenessRecord)
        || proofSnapshots.has(state.activeStep?.avoidableRecord)) {
        state.activeStep = null;
      }
      hiddenRectangleReports.clear();
      avoidableRectangleReports.clear();
      proofSnapshots = new WeakMap();
      // These are state accessors, whose names differ from the local report keys.
      for (const key of [...ordinaryReportKeys, ...extendedReportKeys,
        'doubleGuardianReport', 'selectedDoubleGuardianIndex', 'selectedIndex',
        'selectedType2Index', 'selectedType5Index', 'selectedType3Index',
        'selectedType4Index', 'selectedType6Index', 'selectedType7Index', 'selectedType8Index',
        'selectedType9Index', 'selectedType3Family', 'selectedExtendedType1Index',
        'selectedExtendedType2Index', 'selectedExtendedType4Index', 'selectedExtendedType6Index',
        'selectedExtendedType7Index', 'selectedExtendedType8Index', 'selectedExtendedType9Index',
      ]) state[key] = null;
      state.activeType = null;
      for (const [element, label] of [
        [elements.results, 'Unique Rectangle'], [elements.extendedResults, 'Extended Unique Rectangle'],
        [elements.hiddenRectangleResults, 'Hidden Unique Rectangle'],
        [elements.avoidableUrResults, 'Avoidable Unique Rectangle'],
        [elements.avoidableEurResults, 'Avoidable Extended Unique Rectangle'],
        [elements.avoidableHiddenResults, 'Avoidable Hidden Rectangle'],
        [elements.doubleGuardianResults, 'Double Guardian'],
      ]) if (element) element.textContent = `No ${label} search has been run.`;
    }

    function rememberProofs(records, candidateGrid, fixedGrid) {
      const snapshot = { candidateGrid, fixedGrid };
      for (const record of records) proofSnapshots.set(record, snapshot);
    }

    function rectangleProofApplicable(record) {
      const snapshot = proofSnapshots.get(record);
      if (!snapshot) return true;
      const grid = state.grid || [];
      return state.candidates.every((values, cell) => {
        const fixed = snapshot.fixedGrid[cell];
        if (fixed) return grid[cell] === fixed;
        const searched = snapshot.candidateGrid[cell] || [];
        return grid[cell] ? searched.includes(grid[cell])
          : (values || []).every(digit => searched.includes(digit));
      });
    }

    function organizeUniquenessFamilies() {
      const body = document.querySelector('#uniquenessPanel > .pom-body');
      if (!body || body.dataset.familyCategoriesBuilt === 'true') return;
      const avoidableHost = body.querySelector(':scope > details#avoidableUniquenessFamily');
      const avoidableBody = avoidableHost?.querySelector(':scope > .uniqueness-family-body');
      if (avoidableHost && avoidableBody) {
        [...avoidableBody.children]
          .filter(child => child.matches('details.uniqueness-family'))
          .forEach(panel => body.appendChild(panel));
        avoidableHost.remove();
      }
      const panels = [...body.children].filter(child => child.matches('details.uniqueness-family'));
      const names = new Map(panels.map(panel => [
        panel.id === 'symmetricalPlacementPanel' ? 'Symmetrical Placement'
          : panel.querySelector(':scope > summary span')?.textContent.trim(), panel,
      ]));
      const folderIds = {
        'Unique Rectangle': 'uniquenessFolderUnique',
        'Hidden Rectangle': 'uniquenessFolderHidden',
        'Avoidable Unique Rectangle': 'uniquenessFolderAvoidableUr',
        'Extended Unique Rectangle': 'uniquenessFolderExtended',
        'Avoidable Extended Unique Rectangle': 'uniquenessFolderAvoidableEur',
        'Avoidable Hidden Rectangle': 'uniquenessFolderAvoidableHidden',
        'Bivalve Universal Grave': 'uniquenessFolderBug',
        'Avoidable Bivalve Universal Grave': 'uniquenessFolderAvoidableBug',
        'B.U.G.-Lite': 'uniquenessFolderBugLite',
        'Reverse B.U.G.': 'uniquenessFolderReverseBug',
        'Multivalve Universal Grave': 'uniquenessFolderMug',
        'Permeable Universal Grave': 'uniquenessFolderPermeable',
        'Symmetrical Placement': 'uniquenessFolderSymmetrical',
        'Anti-Symmetrical Placement': 'antiSymPanel',
        'Strmckr’s Double Guardian': 'uniquenessFolderDoubleGuardian',
        'Q.D.P.': 'uniquenessFolderQiu',
        'Uniqueness Clue Cover: “Yuck”': 'uniquenessFolderUcc',
      };
      names.forEach((panel, name) => { if (folderIds[name]) panel.id = folderIds[name]; });
      const categories = [
        ['ALS-based Rectangles', [
          'Unique Rectangle', 'Avoidable Unique Rectangle',
          'Extended Unique Rectangle', 'Avoidable Extended Unique Rectangle',
        ]],
        ['AHS-based Rectangles', [
          'Hidden Rectangle', 'Avoidable Hidden Rectangle',
        ]],
        ['Grave Theory', [
          'Bivalve Universal Grave', 'Avoidable Bivalve Universal Grave',
          'B.U.G.-Lite', 'Reverse B.U.G.', 'Multivalve Universal Grave', 'Permeable Universal Grave',
        ]],
        ['Symmetrical', ['Symmetrical Placement', 'Anti-Symmetrical Placement']],
        ['Exotic', ['Strmckr’s Double Guardian', 'Q.D.P.', 'Uniqueness Clue Cover: “Yuck”']],
      ];
      for (const [title, members] of categories) {
        const selected = members.map(name => names.get(name)).filter(Boolean);
        if (!selected.length) continue;
        const category = document.createElement('details');
        category.className = 'pom-panel uniqueness-family uniqueness-category';
        category.id = ({
          'ALS-based Rectangles': 'uniquenessCategoryAls',
          'AHS-based Rectangles': 'uniquenessCategoryAhs',
          'Grave Theory': 'uniquenessCategoryGrave',
          Symmetrical: 'uniquenessCategorySymmetrical',
          Exotic: 'uniquenessCategoryExotic',
        })[title];
        const summary = document.createElement('summary');
        const label = document.createElement('span');
        label.textContent = title;
        summary.appendChild(label);
        category.appendChild(summary);
        const contents = document.createElement('div');
        contents.className = 'uniqueness-family-body uniqueness-category-body';
        selected.forEach(panel => contents.appendChild(panel));
        category.appendChild(contents);
        category.hidden = true;
        body.appendChild(category);
      }
      body.dataset.familyCategoriesBuilt = 'true';
    }
    organizeUniquenessFamilies();
    document.getElementById('uccBuild')?.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      const originalGivens = [...state.originalGivens];
      const grid = [...state.grid];
      const candidateGrid = core.cloneCandidates(state.candidates);
      const epoch = reportEpoch;
      if (state.activeStep?.tech === 'uniqueness-clue-cover') {
        state.activeStep = null;
        actions.renderBoard();
      }
      const token = actions.setBusy(true);
      actions.openReportPanel(uccResults);
      uccResults.textContent = 'Checking U.C.C. areas…';
      actions.scheduleSearch(async () => {
        try {
          const report = await actions.runSearchWorker('uniqueness-clue-cover', {
            originalGivens,
            grid,
            candidateGrid,
            uccAssetBase: new URL('./src/', document.baseURI).href,
          });
          if (epoch !== reportEpoch) return;
          uccResults.textContent = report.unavailable || (report.records.length ? ''
            : report.incomplete ? 'No proved eliminations. Some areas reached the search limit.'
              : 'No Uniqueness Clue Cover eliminations found.');
          if (report.unavailable) return;
          for (const record of report.records) {
            const clues = record.clues.map(({ cell, digit }) => core.cellName(cell) + '=' + digit);
            const proof = record.area + ' {' + clues.join(', ') + '} · each completion with a removed candidate shares its footprint';
            const describe = items => 'Uniqueness Clue Cover: ' + proof + ' => ' + core.formatRemovals(items);
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'chain-result';
            button.textContent = describe(record.eliminations);
            button.addEventListener('click', () => {
              if (epoch !== reportEpoch) return;
              if (Object.values(state.variants || {}).some(Boolean)) {
                actions.setStatus('Uniqueness Clue Cover currently supports classic Sudoku.', 'warn');
                return;
              }
              if (record.clues.some(({ cell, digit }) => state.grid[cell] !== digit)) {
                actions.setStatus('A clue or placement has changed. Run the search again.', 'warn');
                return;
              }
              const items = core.eliminationItems({ items: record.eliminations }, state.candidates)
                .filter(({ cell }) => !state.grid[cell]);
              if (!items.length) {
                actions.setStatus('These eliminations are no longer on the grid.', 'warn');
                return;
              }
              for (const other of uccResults.querySelectorAll('.selected')) other.classList.remove('selected');
              button.classList.add('selected');
              const vertices = record.clues.map(({ cell }) => cell);
              state.activeStep = {
                tech: 'uniqueness-clue-cover', name: 'Uniqueness Clue Cover', desc: describe(items),
                at: vertices, vertices, elim: { items },
              };
              actions.renderBoard();
              actions.focusMap();
              actions.setStatus('Uniqueness Clue Cover selected.', 'ok');
            });
            uccResults.appendChild(button);
          }
          if (report.incomplete && report.records.length) {
            const note = document.createElement('p');
            note.textContent = 'Some areas reached the search limit.';
            uccResults.appendChild(note);
          }
        } catch (error) {
          if (epoch === reportEpoch && !actions.isSearchCancelled(error)) {
            const reason = error?.message || String(error || 'Unknown search error.');
            uccResults.textContent = `Could not complete the Uniqueness Clue Cover search. ${reason}`;
          }
        } finally {
          actions.setBusy(false, token);
        }
      });
    });
    // The uniqueness header is a launcher: keep every category and object
    // folder collapsed until the user explicitly opens one.
    document.querySelectorAll('#uniquenessPanel details.uniqueness-family').forEach(folder => {
      folder.open = false;
      folder.hidden = true;
    });
    document.querySelectorAll('[data-uniqueness-category-open]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const category = document.getElementById({
          als: 'uniquenessCategoryAls', ahs: 'uniquenessCategoryAhs',
          grave: 'uniquenessCategoryGrave', symmetrical: 'uniquenessCategorySymmetrical',
          exotic: 'uniquenessCategoryExotic',
        }[button.dataset.uniquenessCategoryOpen]);
        if (!category) return;
        const uniquenessPanel = document.getElementById('uniquenessPanel');
        if (uniquenessPanel) uniquenessPanel.open = true;
        category.open = true;
        category.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
    document.querySelectorAll('[data-uniqueness-folder-open]').forEach(button => {
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const folderKey = {
          unique: 'uniquenessFolderUnique', hidden: 'uniquenessFolderHidden',
          'avoidable-ur': 'uniquenessFolderAvoidableUr', extended: 'uniquenessFolderExtended',
          'avoidable-eur': 'uniquenessFolderAvoidableEur', 'avoidable-hidden': 'uniquenessFolderAvoidableHidden',
          bug: 'uniquenessFolderBug', 'avoidable-bug': 'uniquenessFolderAvoidableBug',
          'bug-lite': 'uniquenessFolderBugLite',
          'reverse-bug': 'uniquenessFolderReverseBug', mug: 'uniquenessFolderMug',
          permeable: 'uniquenessFolderPermeable', antiSym: 'antiSymPanel', symmetrical: 'uniquenessFolderSymmetrical',
          'double-guardian': 'uniquenessFolderDoubleGuardian', qiu: 'uniquenessFolderQiu',
          ucc: 'uniquenessFolderUcc',
        }[button.dataset.uniquenessFolderOpen];
        const folder = document.getElementById(folderKey || button.dataset.uniquenessFolderOpen);
        if (!folder) return;
        const uniquenessPanel = document.getElementById('uniquenessPanel');
        if (uniquenessPanel) uniquenessPanel.open = true;
        document.querySelectorAll('#uniquenessPanel .uniqueness-category').forEach(openCategory => {
          openCategory.open = false;
          openCategory.hidden = true;
          openCategory.classList.remove('uniqueness-category-focus');
        });
        document.querySelectorAll('#uniquenessPanel details.uniqueness-family').forEach(openFolder => {
          openFolder.open = false;
          openFolder.hidden = true;
        });
        const category = folder.closest('.uniqueness-category');
        if (category) {
          category.hidden = false;
          category.open = true;
          category.classList.add('uniqueness-category-focus');
        }
        folder.hidden = false;
        folder.open = true;
        if (folder.id === 'uniquenessFolderHidden') render();
        folder.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });

    const bugSearch = app.bugSearch.create({
      elements: {
        button: document.getElementById('bugBuild'), results: document.getElementById('bugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.bugReports; },
        set reports(value) { state.bugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const bugLiteSearch = app.bugSearch.create({
      lite: true,
      elements: {
        button: document.getElementById('bugLiteBuild'), results: document.getElementById('bugLiteResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.bugLiteReports; },
        set reports(value) { state.bugLiteReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const reverseBugSearch = app.bugSearch.create({
      reverse: true,
      elements: {
        button: document.getElementById('reverseBugBuild'), results: document.getElementById('reverseBugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get originalGivens() { return state.originalGivens; },
        get fixedGrid() { return state.fixedGrid; },
        get reports() { return state.reverseBugReports; },
        set reports(value) { state.reverseBugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const qiuSearch = app.bugSearch.create({
      qiu: true,
      elements: {
        button: document.getElementById('qiuBuild'), results: document.getElementById('qiuResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get grid() { return state.grid; },
        get reports() { return state.qiuReports; },
        set reports(value) { state.qiuReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const mugSearch = app.bugSearch.create({
      mug: true,
      elements: {
        button: document.getElementById('mugBuild'), results: document.getElementById('mugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.mugReports; },
        set reports(value) { state.mugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const pugSearch = app.bugSearch.create({
      pug: true,
      elements: {
        button: document.getElementById('pugBuild'), results: document.getElementById('pugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get reports() { return state.pugReports; },
        set reports(value) { state.pugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    const avoidableBugSearch = app.bugSearch.create({
      avoidable: true,
      elements: {
        button: document.getElementById('avoidableBugBuild'), results: document.getElementById('avoidableBugResults'),
      },
      state: {
        get candidates() { return state.candidates; },
        get grid() { return state.grid; },
        get originalGivens() { return state.originalGivens; },
        get reports() { return state.avoidableBugReports; },
        set reports(value) { state.avoidableBugReports = value; },
        get activeStep() { return state.activeStep; },
        set activeStep(value) { state.activeStep = value; },
      },
      actions, core,
    });
    function candidateGridKey(grid = state.candidates) {
      return JSON.stringify((grid || []).map(values =>
        [...new Set(values || [])].sort((left, right) => left - right)));
    }

    function avoidableDescription(record) {
      const floor = core.cellGroupName(record.floor || []);
      const cells = core.cellGroupName(record.cells || []);
      const solved = record.proof?.solvedCell === undefined ? ''
        : `; solved (${record.proof.solvedDigit})${core.cellName(record.proof.solvedCell)}`;
      if (record.type === 'avoidable-hidden-1') {
        const missing = record.proof?.missingCell;
        const setup = missing === undefined ? `restored non-given floor ${floor}`
          : `missing (${record.proof.missingDigit})${core.cellName(missing)}`;
        const locks = record.houseLocks?.length
          ? ` · (${record.lockedDigit}) locked in ${hiddenRectangleLockText(record.houseLocks, core)}` : '';
        const bivalue = record.internalProof?.bivalueCells;
        const support = bivalue?.length ? ` · bivalue ${core.cellGroupName(bivalue)}` : '';
        return `Avoidable Hidden Rectangle Type 1.1: (${record.digits.join('')}) ${cells} · ${setup}${locks}${support} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-2' || record.type === 'avoidable-hidden-5') {
        const missing = record.proof?.missingCell === undefined ? ''
          : ` · missing (${record.proof.missingDigit})${core.cellName(record.proof.missingCell)}`;
        const locks = record.houseLocks?.length
          ? ` · covers ${hiddenRectangleLockText(record.houseLocks, core)}` : '';
        const guardians = record.guardianGroups?.length
          ? record.guardianGroups.map(group => core.cellGroupName(group)).join(' / ') : core.cellGroupName(record.guardianCells || []);
        return `Avoidable Hidden Rectangle Type ${record.type.slice(-1)}.1: (${record.digits.join('')}) ${cells}${missing}${locks}; external guardians ${guardians} off forces the trade => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (String(record.type || '').startsWith('avoidable-hidden-3-')) {
        const variant = record.type.slice('avoidable-hidden-3-'.length).toUpperCase();
        const support = record.ahsLocks?.length ? `; AHS locks ${record.ahsLocks.length}` : '';
        return `Avoidable Hidden Rectangle Type 3.1 ${variant}: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}${support} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-4') {
        return `Avoidable Hidden Rectangle Type 4.1: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}; sector lock => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-6') {
        return `Avoidable Hidden Rectangle Type 6.1: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}; restricted fish => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-7') {
        return `Avoidable Hidden Rectangle Type 7.1: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}; internal strong link => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-8') {
        return `Avoidable Hidden Rectangle Type 8.1: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}; external guardian trade ${core.cellGroupName(record.guardianCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-hidden-9') {
        return `Avoidable Hidden Rectangle Type 9.1: (${record.digits.join('')}) ${cells}; restored non-given floor ${floor}; linked guardian trade ${core.cellGroupName(record.guardianCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.proof?.missingCandidates?.length) {
        const missing = core.formatRemovals(record.proof.missingCandidates);
        const deduction = record.type === 'avoidable-3'
          ? `subset ${core.cellGroupName(record.subsetCells)} with roof ${core.cellGroupName(record.ceiling)}`
          : record.type === 'avoidable-4'
            ? `(${record.lockedDigit}) locked at ${core.cellGroupName(record.ceiling)} in ${core.sectorGroupName(record.targetUnits)}`
          : record.type === 'avoidable-6'
            ? `(${record.lockedDigit}) restricted fish ${record.proof.fish.map(({ bases, covers }) =>
              `[${core.sectorGroupName(bases)}/${core.sectorGroupName(covers)}]`).join(' or ')}`
          : record.type === 'avoidable-7'
            ? record.internalLinks.map(link => {
              const [digit] = link.startingDigits;
              return `(${digit})${core.cellGroupName(link.activeCells)}=(${digit})${core.cellGroupName(link.linkedCells)}`;
            }).join(', ')
          : record.type === 'avoidable-8'
            ? `(${record.externalDigit})${core.cellName(record.externalCell)} switches off ${core.cellGroupName(record.guardianCells)} via ${record.forcingPlacements.map(({ cell, digit, sector }) =>
              `(${digit})${core.cellName(cell)} in ${core.sectorGroupName([sector])}`).join(', ')}`
          : record.type === 'avoidable-9'
            ? `guardian chain ${record.guardians.map(({ digit, cells }) =>
              `(${digit})${core.cellGroupName(cells)}`).join(' / ')}`
            : `shared escape (${record.extraDigit}) in ${core.cellGroupName(record.zCells)}`;
        return `${record.classification}: (${record.digits.join('')}) ${cells} · missing ${missing} · ${deduction} => ${core.formatRemovals(record.eliminations)}`;
      }
      if (record.type === 'avoidable-2' || record.type === 'avoidable-5') {
        return `Avoidable Unique Rectangle Type ${record.type.slice(-1)}.1: (${record.digits.join('')}) ${cells}; shared escape (${record.extraDigit}) in ${core.cellGroupName(record.zCells || [])}; partial construct with solved non-given floor ${floor} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (String(record.type || '').startsWith('avoidable-3')) {
        const variant = record.type === 'avoidable-3-als' ? 'ALS' : record.type === 'avoidable-3-xz' ? 'ALS-XZ'
          : record.type === 'avoidable-3-xy' ? 'ALS-XY' : record.type === 'avoidable-3-chain' ? 'ALS-Chain' : 'pseudo-cell';
        return `Avoidable Unique Rectangle Type 3.1 ${variant}: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${variant} proof${record.alsCells?.length ? ' {' + core.cellGroupName(record.alsCells) + '}' : ''} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-4') {
        return `Avoidable Unique Rectangle Type 4.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${record.lockedDigit} sector lock => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-6') {
        return `Avoidable Unique Rectangle Type 6.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; ${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-7') {
        return `Avoidable Unique Rectangle Type 7.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; internal strong-link proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-8') {
        return `Avoidable Unique Rectangle Type 8.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; external guardians ${core.cellGroupName(record.guardianCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-9') {
        return `Avoidable Unique Rectangle Type 9.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}; open-chain or guardian-ring proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-1') {
        return `Avoidable Extended Unique Rectangle Type 1.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; exception ${core.cellName(record.exception)} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-2' || record.type === 'avoidable-extended-5') {
        return `Avoidable Extended Unique Rectangle Type ${record.type.slice(-1)}.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; shared escape (${record.extraDigit}) in ${core.cellGroupName(record.zCells || [])} => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (String(record.type || '').startsWith('avoidable-extended-3-')) {
        const variant = record.type.endsWith('-als') ? 'ALS' : record.type.endsWith('-xz') ? 'ALS-XZ'
          : record.type.endsWith('-xy') ? 'ALS-XY' : 'ALS-Chain';
        return `Avoidable Extended Unique Rectangle Type 3.1 - ${variant}: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ALS proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-4') {
        return `Avoidable Extended Unique Rectangle Type 4.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ${record.lockedDigit} sector lock => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-6') {
        return `Avoidable Extended Unique Rectangle Type 6.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; ${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-7') {
        return `Avoidable Extended Unique Rectangle Type 7.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; internal strong-link proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-8') {
        return `Avoidable Extended Unique Rectangle Type 8.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; external guardian proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.type === 'avoidable-extended-9') {
        return `Avoidable Extended Unique Rectangle Type 9.1: (${record.digits.join('')}) eUR ${cells}; restored non-given bivalve ${core.cellName(record.proof?.restoredCell)} = ${record.proof?.restoredPair?.join('')}; open-chain or guardian-ring proof => ${core.formatRemovals(record.eliminations || [])}`;
      }
      if (record.proof?.missingDigit != null) {
        return `Avoidable Unique Rectangle Type 1.1: (${record.digits.join('')}) ${cells} · ${core.cellName(record.exception)} is missing (${record.proof.missingDigit}) => ${core.formatRemovals(record.eliminations || [])}`;
      }
      return `Avoidable Unique Rectangle Type 1.1: (${record.digits.join('')}) ${cells}; partial construct with solved non-given floor ${floor}${solved}; alternate (${record.proof?.alternate})${core.cellName(record.exception)} would complete the deadly trade => ${core.formatRemovals(record.eliminations || [])}`;
    }

    function avoidableStrongLinks(record) {
      if (record.type === 'avoidable-7') return record.internalLinks;
      if (record.type !== 'avoidable-hidden-1') return [];
      return (record.houseLocks || []).map(({ seats: [left, right], digit = record.lockedDigit }) => ({
        activeCells: [left], linkedCells: [right], startingDigits: [digit], linkDigits: [digit], linkType: 0,
      }));
    }

    function renderAvoidable(kind = 'ur') {
      const extended = kind === 'eur';
      const hidden = kind === 'ahr';
      const element = hidden ? elements.avoidableHiddenResults
        : extended ? elements.avoidableEurResults : elements.avoidableUrResults;
      if (!element) return;
      element.textContent = '';
      const reports = [...avoidableRectangleReports].filter(([type]) =>
        hidden ? type.startsWith('avoidable-hidden-')
          : type.startsWith('avoidable-extended-') === extended).map(([, report]) => report);
      if (!reports.length) {
        element.textContent = hidden ? 'No Avoidable Hidden Rectangle search has been run.'
          : extended ? 'No Avoidable Extended Unique Rectangle search has been run.' : 'No Avoidable Unique Rectangle search has been run.';
        return;
      }
      const records = reports.flatMap(report => report.results || []);
      if (!records.length) {
        element.textContent = hidden ? 'No Avoidable Hidden Rectangle results were found.'
          : extended ? 'No Avoidable Extended Unique Rectangle Type 1.1 results were found.' : 'No Avoidable Unique Rectangle results were found.';
        return;
      }
      const list = document.createElement('ul');
      list.className = 'chain-list';
      records.forEach((record, index) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'chain-result';
        button.textContent = avoidableDescription(record);
        const selected = state.activeStep?.avoidableRecord === record;
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        button.addEventListener('click', () => {
          const items = core.eliminationItems({ items: record.eliminations || [] }, state.candidates);
          state.activeStep = { tech: record.tech, name: record.classification, desc: button.textContent,
            at: record.cells, digits: record.digits, elim: { items }, avoidableRecord: record,
            uniquenessStrongLinks: avoidableStrongLinks(record),
            rectangleApplicable: rectangleProofApplicable(record) };
          actions.renderBoard(); renderAvoidable(kind); actions.focusMap();
          if (!state.activeStep.rectangleApplicable) {
            actions.setStatus('Rerun this search to verify the proof against the current pencilmarks.', 'warn');
            return;
          }
          actions.setStatus((hidden ? 'Avoidable Hidden Rectangle Type 1.1'
            : extended ? 'Avoidable Extended Unique Rectangle Type 1.1' : 'Avoidable Unique Rectangle') + ' result ' + (index + 1) + ' selected.', 'ok');
        });
        item.appendChild(button); list.appendChild(item);
      });
      element.appendChild(list);
    }

    function type3PlusDigits(record) {
      if (Array.isArray(record.plusDigits)) return record.plusDigits;
      return [...new Set((record.plusCells || []).flatMap(cell =>
        (state.candidates[cell] || []).filter(digit => !(record.digits || []).includes(digit))))]
        .sort((left, right) => left - right);
    }

    function type3Label(family) {
      return family === 'extended-3' ? 'Extended Unique Rectangle Type 3 - ALS'
        : family === 'extended-3-xz' ? 'Extended Unique Rectangle Type 3 - ALS-XZ'
        : family === 'extended-3-xy' ? 'Extended Unique Rectangle Type 3 - ALS-XY'
        : family === 'extended-3-chain' ? 'Extended Unique Rectangle Type 3 - ALS-Chain'
        : family === '3b' ? 'Unique Rectangle Type 3 - ALS-XZ'
        : family === '3c' ? 'Unique Rectangle Type 3 - ALS-XY'
        : family === '3d' ? 'Unique Rectangle Type 3 - ALS-Chain'
        : 'Unique Rectangle Type 3 - ALS';
    }

    function type3AlsRecord(record) {
      if (record.alsRecord) return record.alsRecord;
      const records = record.alsRecords || [];
      return records[0] || {
        uniqueID: `uniqueness-type-3:${(record.alsCells || []).join(',')}:${(record.alsDigits || []).join(',')}`,
        alsAllCells: [...(record.alsCells || [])],
        alsDigits: [...(record.alsDigits || [])],
      };
    }

    function type3UrAlsLinks(record) {
      if (Array.isArray(record.urAlsLinks)) return record.urAlsLinks;
      const alsRecords = record.alsRecords?.length ? record.alsRecords : [type3AlsRecord(record)];
      const pair = new Set(record.digits || []);
      const links = [];
      for (const cell of record.plusCells || []) {
        for (const digit of state.candidates[cell] || []) {
          if (pair.has(digit)) continue;
          for (const [alsIndex, als] of alsRecords.entries()) {
            const locations = (als.alsAllCells || []).filter(alsCell =>
              (state.candidates[alsCell] || []).includes(digit));
            if (!locations.length) continue;
            const peers = new Set(core.peersOf(cell));
            if (locations.every(alsCell => peers.has(alsCell))) {
              links.push({ cell, digit, alsIndex });
            }
          }
        }
      }
      return links;
    }

    function type7StrongLinkText(record) {
      const links = record.internalLinks || [];
      const gateText = links.map(link => {
        const digit = Number(link.startingDigits?.[0] ?? link.linkDigits?.[0]);
        return `(${digit})${core.cellGroupName(link.activeCells || [])}=`
          + `(${digit})${core.cellGroupName(link.linkedCells || [])}`;
      });
      const parts = [];
      const bivalves = (record.bivalueCells || []).map(cell =>
        `(${(state.candidates[cell] || []).join('')})${core.cellName(cell)}`);
      if (bivalves.length) parts.push(`Bivalve ${bivalves.join(', ')}`);
      if (gateText.length) {
        parts.push(gateText.join(', '));
      }
      for (const ring of record.internalRings || []) {
        const proof = core.formatChainEureka(ring).split(' => ')[0];
        parts.push(proof);
      }
      return parts.join('; ') || 'internal strong links';
    }

    function type8GuardLinkText(record) {
      return (record.guardLinks || []).map(link =>
        `(${link.digit})${core.cellName(link.cells?.[0])}=${core.cellGroupName((link.cells || []).slice(1))}`)
        .join('; ');
    }

    function type8ForcingText(record) {
      const proof = type8ForcingProof(record, core);
      return proof ? '; ' + proof.text : '';
    }

    function stepFromResult(record, type, family = '3a') {
      if (isHiddenRectangle(type)) return hiddenRectangleStep(record, state.candidates, core);
      if (type === 'double-guardian') return doubleGuardianStep(record, state.candidates, core);
      if (type === 9 || type === 'extended-9') return type9Step(record, state.candidates, core);
      const isExternalRectangle = type === 8 || type === 'extended-8';
      const forcingProof = isExternalRectangle ? type8ForcingProof(record, core) : null;
      const isType7 = type === 7 || type === 'extended-7';
      const isAlsXz = family === '3b' || family === 'extended-3-xz';
      const isAlsXy = family === '3c' || family === 'extended-3-xy';
      const showAlsPath = isAlsXz || isAlsXy || family === '3d' || family === 'extended-3-chain';
      const items = core.eliminationItems({ items: record.eliminations || [] }, state.candidates);
      const cells = [...(record.cells || [])];
      const plusDigits = type === 3 ? type3PlusDigits(record) : [];
      const alsDigits = record.alsDigits || [];
      const digits = type === 2 || type === 5 || type === 'extended-2-5'
        ? [record.extraDigit]
        : type === 3
          ? plusDigits
        : isExternalRectangle && record.guardDigits?.length
          ? [...new Set([...(record.digits || []), ...record.guardDigits])]
        : record.digits || [];
      const label = type === 3 ? type3Label(family)
        : type === 'extended-1' ? 'Extended Unique Rectangle Type 1'
        : type === 'extended-2-5' ? record.classification
        : type === 'extended-4' ? 'Extended Unique Rectangle Type 4'
        : type === 'extended-6' ? 'Extended Unique Rectangle Type 6'
        : type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)'
        : type === 5 ? 'Unique Rectangle Type 5'
        : type === 2 ? 'Unique Rectangle Type 2 | 5'
        : type === 7 ? 'Hidden Unique Rectangle (Type 7)'
        : isExternalRectangle ? 'External Unique Rectangle (Type 8)'
        : `Unique Rectangle Type ${type}`;
      const highlightedCells = type === 'extended-1'
        ? [...new Set([...cells, record.exception].filter(cell => Number.isInteger(cell)))]
        : type === 3
        ? [...new Set([...cells, ...(record.alsCells || []),
          ...(record.alsRecords || []).flatMap(als => als.alsAllCells || [])])]
        : isExternalRectangle
          ? [...new Set([...cells, ...(record.breakerCells || []), ...(record.zCells || []),
            ...(record.guardianCells || []),
              record.externalCell, record.guardianCell,
            ...(forcingProof?.cells || []),
            ...(record.forcingChain?.steps || []).flatMap(step => [
              ...(step.entry?.cells || []), ...(step.exit?.cells || []),
            ])]
            .filter(cell => Number.isInteger(cell)))]
          : cells;
      const description = type === 'extended-1'
        ? `${label}: (${record.digits.join('')}) ${core.cellGroupName(cells)}; `
          + `extra ${core.cellName(record.exception)} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 'extended-2-5'
        ? `${label}: (${record.digits.join('')}) eUR ${core.cellGroupName(cells)}; `
          + `extra ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 3
        ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
          + `${(record.alsRecords || []).length > 1 ? 'ALS sets' : 'ALS'} `
          + `{${(record.alsRecords || []).length > 1
            ? record.alsRecords.map(als => core.cellGroupName(als.alsAllCells || [])).join(' + ')
            : core.cellGroupName(record.alsCells || [])}} `
          + `Digits {${alsDigits.join('')}}${record.rccDigits?.length
            ? `; RCC {${record.rccDigits.join('')}}` : ''} => `
          + core.formatRemovals(record.eliminations || [])
        : type === 5
          ? `${label}: (${record.digits.join('')}) UR ${core.cellGroupName(cells)}; `
            + `pincered ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => `
            + core.formatRemovals(record.eliminations || [])
        : type === 4 || type === 'extended-4'
          ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
            + `${record.lockedDigit} bound in ${core.cellGroupName(record.targetCells)} => `
            + core.formatRemovals(record.eliminations || [])
          : type === 6 || type === 'extended-6'
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + `${record.lockedDigit} restricted fish => ${core.formatRemovals(record.eliminations || [])}`
          : isType7
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + `${type7StrongLinkText(record)} => `
              + core.formatRemovals(record.eliminations || [])
          : isExternalRectangle
            ? `${label}: (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(cells)}; `
              + (record.guardianPair
                ? `guardians (${record.breakerDigit}) `
                  + record.guardianCells.map(cell => core.cellName(cell)).join(' or ')
                : `guardian (${record.breakerDigit ?? record.externalDigit}) `)
              + (record.guardianPair ? ''
                : `${record.breakerCells?.length ? core.cellGroupName(record.breakerCells) : core.cellName(record.externalCell)}`)
              + (record.forcingSectors?.length ? ` in ${core.sectorGroupName(record.forcingSectors)}` : '')
              + type8ForcingText(record) + ' => '
              + core.formatRemovals(record.eliminations || [])
          : `${label}: (${digits.join('')}) ${core.cellGroupName(cells)} => `
            + core.formatRemovals(record.eliminations || []);
      return {
        tech: type === 'extended-1' ? 'uniqueness-extended-type-1'
          : type === 'extended-4' ? 'uniqueness-extended-type-4'
          : type === 'extended-6' ? 'uniqueness-extended-type-6'
          : type === 'extended-7' ? 'uniqueness-extended-type-7'
          : type === 'extended-8' ? 'uniqueness-extended-type-8'
          : type === 3 && record.extended ? record.tech
          : type === 'extended-2-5' ? 'uniqueness-extended-type-2-5' : `uniqueness-type-${type}`,
        name: label,
        structureName: label,
        desc: description,
        elim: { items },
        at: highlightedCells,
        vertices: type === 3 || isExternalRectangle || type === 'extended-1' || type === 'extended-2-5'
          ? cells : highlightedCells,
        digits,
        alsRecord: type === 3 ? type3AlsRecord(record) : null,
        alsRecords: type === 3 ? (record.alsRecords || [type3AlsRecord(record)]) : null,
        alsExclusionDigits: type === 3 && !isAlsXz && !isAlsXy
          ? (record.alsExclusionDigits || []) : [],
        uniquenessUrAlsLinks: type === 3 ? type3UrAlsLinks(record) : [],
        uniquenessAlsLockedCandidates: type === 3 ? (record.alsLockedCandidates || []) : [],
        uniquenessRccLinks: forcingProof ? forcingProof.weak : showAlsPath
          ? (record.rccConnections || []) : [],
        uniquenessStrongLinks: forcingProof ? forcingProof.strong : isType7 ? (record.internalLinks || [])
          : isExternalRectangle
            ? record.externalMode === 'forcing-chain'
              ? (record.forcingChain?.steps || []).map(step => ({
                activeCells: [...(step.entry?.cells || [])],
                linkedCells: [...(step.exit?.cells || [])],
                startingDigits: [...(step.entry?.digits || [])],
                linkDigits: [...(step.exit?.digits || step.entry?.digits || [])],
                linkType: step.linkType,
              }))
              : (record.guardLinks || []).map(link => ({
                activeCells: [record.externalCell],
                linkedCells: (link.cells || []).filter(cell => cell !== record.externalCell),
                startingDigits: [link.digit],
                linkDigits: [link.digit],
                linkType: 0,
              }))
            : [],
        ahsRecord: isExternalRectangle ? (record.ahsRecord || null) : null,
        ahsRecords: isExternalRectangle ? (record.ahsRecords || []) : null,
        uniquenessForcingOnAtoms: forcingProof?.onAtoms || [],
        uniquenessForcingOffAtoms: forcingProof?.offAtoms || [],
        externalGuardAtoms: isExternalRectangle && !forcingProof
          ? record.breakerCells?.length
            ? record.breakerCells.map(cell => `${cell}:${record.breakerDigit}`)
            : (record.guardDigits || []).map(digit => `${record.externalCell}:${digit}`)
          : [],
        uniquenessRings: isType7
          ? (record.internalRings || [])
          : [],
        uniquenessEliminationsByAls: showAlsPath
          ? (record.eliminationsByAls || []) : [],
        uniquenessRecord: record,
      };
    }

    function appendResultList(container, records, type, family = null) {
      const list = document.createElement('ul');
      list.className = 'chain-list';
      records.forEach(({ record, index }) => {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chain-result';
        const selectedIndex = isHiddenRectangle(type)
            ? (state.activeStep?.uniquenessRecord === record ? index : null)
            : type === 'double-guardian' ? state.selectedDoubleGuardianIndex
            : type === 'extended-1' ? state.selectedExtendedType1Index
            : type === 'extended-2-5' ? state.selectedExtendedType2Index
            : type === 1 ? state.selectedIndex
            : type === 2 ? state.selectedType2Index
              : type === 5 ? state.selectedType5Index
            : type === 4 ? state.selectedType4Index
              : type === 'extended-4' ? state.selectedExtendedType4Index
              : type === 'extended-6' ? state.selectedExtendedType6Index
              : type === 'extended-7' ? state.selectedExtendedType7Index
              : type === 'extended-8' ? state.selectedExtendedType8Index
              : type === 'extended-9' ? state.selectedExtendedType9Index
              : type === 6 ? state.selectedType6Index
                : type === 7 ? state.selectedType7Index
                  : type === 8 ? state.selectedType8Index
                  : type === 9 ? state.selectedType9Index
                    : state.selectedType3Index;
        if (selectedIndex === index && (type !== 3 || state.selectedType3Family === family)) {
          button.classList.add('selected');
        }
        const eliminations = core.formatRemovals(record.eliminations || []);
        const isType9 = type === 9 || type === 'extended-9';
        const proofs = isType9 ? type9Proofs(record) : [];
        const guardianStep = record.doubleGuardian || record.doubleDouble || record.entangledGuardians || record.layered || record.tuplePincer || record.countClasses || record.guardianSeats
          ? doubleGuardianStep(record, state.candidates, core) : null;
        button.textContent = isHiddenRectangle(type)
          ? `${index + 1}. ${hiddenRectangleStep(record, state.candidates, core).desc}`
          : guardianStep
          ? `${index + 1}. ${guardianStep.desc}${guardianStep.seatSummary ? ` [${guardianStep.seatSummary}]` : ''}`
          : isType9 ? (index + 1) + '. ' + (proofs.length > 1
          ? record.classification + ' · ' + core.cellGroupName(record.cells) + ' => ' + eliminations
          : type9Step(record, state.candidates, core).desc)
          : type === 'extended-1'
                ? `${index + 1}. (${record.digits.join('')}) Extended UR ${core.cellGroupName(record.cells)}; `
            + `${core.cellName(record.exception)} => ${eliminations}`
          : type === 'extended-2-5'
            ? `${index + 1}. Type ${record.type}: (${record.digits.join('')}) eUR ${core.cellGroupName(record.cells)}; `
              + `extra ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => ${eliminations}`
          : type === 1
                ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
            + `${core.cellName(record.exception)} => ${eliminations}`
          : type === 2
            ? `${index + 1}. (${record.digits.join('')}) ${core.cellGroupName(record.cells)}; `
              + `+2 cells ${core.cellGroupName(record.zCells)} use ${record.extraDigit} => ${eliminations}`
            : type === 5
              ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
                + `pincered ${record.extraDigit} in ${core.cellGroupName(record.zCells)} => ${eliminations}`
            : type === 4 || type === 'extended-4'
              ? `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
                + `${record.lockedDigit} bound in ${core.cellGroupName(record.targetCells)} => ${eliminations}`
              : type === 6 || type === 'extended-6'
                ? `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
                  + `${record.lockedDigit} restricted fish in ${core.cellGroupName(record.targetCells)} => ${eliminations}`
                : type === 7 || type === 'extended-7'
                  ? `${index + 1}. (${record.digits.join('')}) ${core.cellGroupName(record.cells)}; `
                    + `${type7StrongLinkText(record)} => ${eliminations}`
                  : type === 8 || type === 'extended-8'
                    ? `${index + 1}. (${record.digits.join('')}) UR ${core.cellGroupName(record.cells)}; `
                      + `guardian (${record.breakerDigit ?? record.externalDigit}) `
                      + `${record.breakerCells?.length ? core.cellGroupName(record.breakerCells) : core.cellName(record.externalCell)}`
                      + type8ForcingText(record)
                      + ` => ${eliminations}`
            : `${index + 1}. (${record.digits.join('')}) ${record.extended ? 'eUR' : 'UR'} ${core.cellGroupName(record.cells)}; `
              + `${(record.alsRecords || []).length > 1 ? 'ALS sets' : 'ALS'} {${(record.alsRecords || []).length > 1
                ? record.alsRecords.map(als => core.cellGroupName(als.alsAllCells || [])).join(' + ')
                : core.cellGroupName(record.alsCells || [])}} Digits {${(record.alsDigits || []).join('')}} `
              + `${record.rccDigits?.length ? `RCC {${record.rccDigits.join('')}} ` : ''}`
              + `=> ${eliminations}`;
        button.title = isHiddenRectangle(type) ? `Highlight ${record.classification}`
          : (record.guardianSeats || record.countClasses) ? doubleGuardianStep(record, state.candidates, core).guardianSeatPreview.legend
          : record.tuplePincer ? `Highlight ${record.classification} proof`
          : record.entangledGuardians || record.layered ? `Highlight ${record.classification} proof`
          : record.doubleDouble ? 'Highlight Double Double proof'
          : record.doubleGuardian ? 'Highlight Double Guardian proof'
          : type === 'extended-8' ? 'Highlight External Extended Unique Rectangle'
          : type === 'extended-7' ? 'Highlight Hidden Extended Unique Rectangle'
          : type === 'extended-6' ? 'Highlight Extended Unique Rectangle Type 6'
          : type === 'extended-4' ? 'Highlight Extended Unique Rectangle Type 4' : type === 'extended-1'
          ? 'Highlight Extended Unique Rectangle Type 1'
          : type === 'extended-2-5'
            ? 'Highlight Extended Unique Rectangle Type 2 | 5'
          : type === 3
          ? `Highlight ${type3Label(family)}` : `Highlight Unique Rectangle Type ${type}`;
        button.addEventListener('click', () => select(record, index, type, family));
        item.appendChild(button);
        if (record.tuplePincer?.branchProof) appendTupleProof(item, record, core);
        if (proofs.length > 1 && selectedIndex === index && state.activeType === type) {
          const proofIndex = state.activeStep?.uniquenessRecord === record
            ? state.activeStep.type9ProofIndex : null;
          appendType9ProofOptions(item, record, state.candidates, core, proofIndex,
            selected => select(record, index, type, family, selected));
        }
        list.appendChild(item);
      });
      container.appendChild(list);
    }

    function appendType1Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 1;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 1';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);

      appendResultList(folder, records.map((record, index) => ({ record, index })), 1);
      parent.appendChild(folder);
    }

    function appendHiddenRectangleFolder(parent, records, number) {
      const type = `hidden-rectangle-${number}`;
      const matching = records.filter(record => record.type === type);
      if (!matching.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = `Type ${number}`;
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${matching.length} result${matching.length === 1 ? '' : 's'}`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, matching.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendExtendedType1Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 'extended-1';
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Extended Type 1';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 'extended-1');
      parent.appendChild(folder);
    }

    function appendExtendedType2Folder(parent, report) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 'extended-2-5';
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Extended Type 2 | 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 'extended-2-5');
      parent.appendChild(folder);
    }

    function appendType2Folder(parent, report) {
      const records = (report?.results || []).filter(record => (record.type || 2) === 2);
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 2;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 2 | 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 2);
      parent.appendChild(folder);
    }

    function appendType5Folder(parent, report) {
      const records = (report?.results || []).filter(record => record.type === 5);
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 5;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 5';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 5);
      parent.appendChild(folder);
    }

    function appendType4Folder(parent, report, type = 4) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-4' ? 'Extended Type 4' : 'Type 4';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType6Folder(parent, report, type = 6) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-6' ? 'Extended Type 6' : 'Type 6';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType7Folder(parent, report, type = 7) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)' : 'Hidden Unique Rectangle (Type 7)';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendExternalFolder(parent, report, type = 8) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === type;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = type === 9 || type === 'extended-9' ? 'Type 9'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)' : 'External Unique Rectangle (Type 8)';
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = records.length + ' results';
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), type);
      parent.appendChild(folder);
    }

    function appendType3TechniqueFolder(parent, report, family, title) {
      const records = report?.results || [];
      if (!records.length) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = state.activeType === 3 && state.selectedType3Family === family;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = title;
      const count = document.createElement('span');
      count.className = 'chain-category-count';
      count.textContent = `${records.length} results`;
      summary.append(name, count);
      folder.appendChild(summary);
      appendResultList(folder, records.map((record, index) => ({ record, index })), 3, family);
      parent.appendChild(folder);
    }

    function appendType3Folder(parent, techniques) {
      const count = techniques.reduce((sum, [report]) => sum + (report?.results?.length || 0), 0);
      if (!count) return;
      const folder = document.createElement('details');
      folder.className = 'chain-subcategory';
      folder.open = true;
      const summary = document.createElement('summary');
      const name = document.createElement('strong');
      name.textContent = 'Type 3';
      const countLabel = document.createElement('span');
      countLabel.className = 'chain-category-count';
      countLabel.textContent = `${count} results`;
      summary.append(name, countLabel);
      const children = document.createElement('div');
      children.className = 'chain-subcategories';
      for (const [report, family, title] of techniques) {
        appendType3TechniqueFolder(children, report, family, title);
      }
      folder.append(summary, children);
      parent.appendChild(folder);
    }

    function renderFamily(element, label, reports, appendFolders) {
      element.textContent = '';
      if (!reports.some(Boolean)) {
        element.textContent = `No ${label} search has been run.`;
        return;
      }

      const unsupportedVariants = [...new Set(reports.flatMap(report => report?.unsupportedVariants || []))];
      if (unsupportedVariants.length) {
        const names = {
          diagonal: 'Diagonal', antiDiagonal: 'Anti-Diagonal', windoku: 'Windoku',
          antiKing: 'Anti-King', antiKnight: 'Anti-Knight', nonConsecutive: 'Non-Consecutive',
        };
        const note = document.createElement('p');
        note.textContent = `${label} searches are unavailable with ${unsupportedVariants
          .map(name => names[name] || name).join(', ')} active.`;
        element.appendChild(note);
      }

      if (reports.some(report => report?.results?.length)) {
        const folders = document.createElement('div');
        folders.className = 'chain-subcategories';
        appendFolders(folders);
        element.appendChild(folders);
      } else if (!unsupportedVariants.length) {
        element.textContent = `No ${label} results were found.`;
      }
    }

    function render() {
      if (boardKey !== JSON.stringify(state.originalGivens || [])) resetRectangleReports();
      bugSearch.render();
      bugLiteSearch.render();
      avoidableBugSearch.render();
      reverseBugSearch.render();
      qiuSearch.render();
      mugSearch.render();
      pugSearch.render();
      const currentKey = candidateGridKey();
      if (elements.hiddenRectangleResults) {
        const reports = [...hiddenRectangleReports.values()];
        if (!reports.length) {
          elements.hiddenRectangleResults.textContent = 'No Hidden Unique Rectangle search has been run.';
        } else if (reports.some(report => report.results.length || report.unsupportedVariants?.length)) {
          renderFamily(elements.hiddenRectangleResults, 'Hidden Rectangle', reports, children => {
            const records = reports.flatMap(report => report.results);
            for (const number of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
              appendHiddenRectangleFolder(children, records, number);
            }
          });
        } else {
          elements.hiddenRectangleResults.textContent = 'No Hidden Rectangle results were found.';
        }
      }
      const currentReport = key => {
        const report = state[key];
        if (report?.candidateGridKey !== currentKey) return null;
        if (key === 'doubleGuardianReport' && report.fixedGridKey !== JSON.stringify(state.grid || [])) return null;
        return report;
      };
      const ordinary = ordinaryReportKeys.map(key => state[key]);
      const extended = extendedReportKeys.map(key => state[key]);

      renderFamily(elements.results, 'Unique Rectangle', ordinary, children => {
        const [type1, type2, type3, xz, xy, chain, type4, type6, type7, type8, type9] = ordinary;
        appendType1Folder(children, type1);
        appendType2Folder(children, type2);
        appendType3Folder(children, [
          [type3, '3a', 'ALS'], [xz, '3b', 'ALS-XZ'], [xy, '3c', 'ALS-XY'], [chain, '3d', 'ALS-Chain'],
        ]);
        appendType4Folder(children, type4);
        appendType5Folder(children, type2);
        appendType6Folder(children, type6);
        appendType7Folder(children, type7);
        appendExternalFolder(children, type8);
        appendExternalFolder(children, type9, 9);
      });

      renderFamily(elements.extendedResults, 'Extended Unique Rectangle', extended, children => {
        const [type1, type2, type3, xz, xy, chain, type4, type6, type7, type8, type9] = extended;
        appendExtendedType1Folder(children, type1);
        appendExtendedType2Folder(children, type2);
        appendType3Folder(children, [
          [type3, 'extended-3', 'ALS'], [xz, 'extended-3-xz', 'ALS-XZ'],
          [xy, 'extended-3-xy', 'ALS-XY'], [chain, 'extended-3-chain', 'ALS-Chain'],
        ]);
        appendType4Folder(children, type4, 'extended-4');
        appendType6Folder(children, type6, 'extended-6');
        appendType7Folder(children, type7, 'extended-7');
        appendExternalFolder(children, type8, 'extended-8');
        appendExternalFolder(children, type9, 'extended-9');
      });
      if (elements.doubleGuardianResults) {
        const report = currentReport('doubleGuardianReport');
        renderFamily(elements.doubleGuardianResults, report?.searchLabel || 'Double Guardian', [report], children =>
          appendResultList(children, report.results.map((record, index) => ({ record, index })), 'double-guardian'));
      }
      renderAvoidable();
      renderAvoidable('eur');
      renderAvoidable('ahr');
    }

    function resultElement(type, family) {
      if (isHiddenRectangle(type)) return elements.hiddenRectangleResults;
      if (type === 'double-guardian') return elements.doubleGuardianResults;
      return String(type).startsWith('extended-') || family?.startsWith('extended-')
        ? elements.extendedResults : elements.results;
    }

    function select(record, index, type, family = null, proofIndex = 0) {
      state.activeType = type;
      if (type === 'extended-1') state.selectedExtendedType1Index = index;
      else if (type === 'extended-2-5') state.selectedExtendedType2Index = index;
      else if (type === 1) state.selectedIndex = index;
      else if (type === 2) state.selectedType2Index = index;
      else if (type === 5) state.selectedType5Index = index;
      else if (type === 4) state.selectedType4Index = index;
      else if (type === 'extended-4') state.selectedExtendedType4Index = index;
      else if (type === 'extended-6') state.selectedExtendedType6Index = index;
      else if (type === 'extended-7') state.selectedExtendedType7Index = index;
      else if (type === 'extended-8') state.selectedExtendedType8Index = index;
      else if (type === 'extended-9') state.selectedExtendedType9Index = index;
      else if (type === 6) state.selectedType6Index = index;
      else if (type === 7) state.selectedType7Index = index;
      else if (type === 'double-guardian') state.selectedDoubleGuardianIndex = index;
      else if (type === 8) state.selectedType8Index = index;
      else if (type === 9) state.selectedType9Index = index;
      else if (type === 3) state.selectedType3Index = index;
      if (type === 3) state.selectedType3Family = family;
      state.activeStep = type === 9 || type === 'extended-9'
        ? type9Step(record, state.candidates, core, proofIndex)
        : stepFromResult(record, type, family);
      state.activeStep.rectangleApplicable = rectangleProofApplicable(record);
      actions.renderBoard();
      render();
      actions.openReportPanel(resultElement(type, family));
      actions.focusMap();
      if (!state.activeStep.rectangleApplicable) {
        actions.setStatus('Rerun this search to verify the proof against the current pencilmarks.', 'warn');
        return;
      }
      actions.setStatus(type === 3
        ? `${type3Label(family)} result ${index + 1} selected.`
        : type === 'extended-4' ? `Extended Unique Rectangle Type 4 result ${index + 1} selected.`
        : type === 'extended-6' ? `Extended Unique Rectangle Type 6 result ${index + 1} selected.`
        : type === 'extended-7' ? `Hidden Extended Unique Rectangle (Type 7) result ${index + 1} selected.`
        : type === 'extended-8' ? `External Extended Unique Rectangle (Type 8) result ${index + 1} selected.`
        : type === 'extended-9' || type === 'double-guardian' || isHiddenRectangle(type)
          ? `${record.classification} result ${index + 1} selected.`
        : `${type === 'extended-1' ? 'Extended Unique Rectangle Type 1' : type === 'extended-2-5' ? 'Extended Unique Rectangle Type 2 | 5' : type === 8 ? 'External Unique Rectangle (Type 8)' : type === 7 ? 'Hidden Unique Rectangle (Type 7)' : type === 2
          ? 'Unique Rectangle Type 2' : type === 5 ? 'Unique Rectangle Type 5'
            : `Unique Rectangle Type ${type}`} result ${index + 1} selected.`, 'ok');
    }

    function run(type, event, family = null) {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      state.activeType = type;
      if (type === 3) state.selectedType3Family = family;
      if (type === 'extended-1') state.selectedExtendedType1Index = null;
      else if (type === 'extended-2-5') state.selectedExtendedType2Index = null;
      else if (type === 1) state.selectedIndex = null;
      else if (type === 2) {
        state.selectedType2Index = null;
        state.selectedType5Index = null;
      }
      else if (type === 5) state.selectedType5Index = null;
      else if (type === 4) state.selectedType4Index = null;
      else if (type === 'extended-4') state.selectedExtendedType4Index = null;
      else if (type === 'extended-6') state.selectedExtendedType6Index = null;
      else if (type === 'extended-7') state.selectedExtendedType7Index = null;
      else if (type === 'extended-8') state.selectedExtendedType8Index = null;
      else if (type === 'extended-9') state.selectedExtendedType9Index = null;
      else if (type === 6) state.selectedType6Index = null;
      else if (type === 7) state.selectedType7Index = null;
      else if (type === 'double-guardian') state.selectedDoubleGuardianIndex = null;
      else if (type === 8) state.selectedType8Index = null;
      else if (type === 9) state.selectedType9Index = null;
      else if (type === 3) state.selectedType3Index = null;
      state.activeStep = null;
      actions.renderBoard();
      const searchToken = actions.setBusy(true);
      const doubleDouble = type === 'double-guardian' && family === 'double-double';
      const entangled = type === 'double-guardian' && family === 'entangled-guardians';
      const layeredEntangled = type === 'double-guardian' && family === 'layered-entangled';
      const pincerTuple = type === 'double-guardian' && family === 'pincer-tuple';
      const label = type === 'hidden-rectangle-1' ? 'Hidden Rectangle Type 1'
        : type === 'hidden-rectangle-2-5' ? 'Hidden Rectangle Type 2 | 5'
        : type === 'hidden-rectangle-3' ? `Hidden Rectangle Type 3 · ${hiddenType3Names[family]}`
        : type === 'hidden-rectangle-4' ? 'Hidden Rectangle Type 4'
        : type === 'hidden-rectangle-6' ? 'Hidden Rectangle Type 6'
        : type === 'hidden-rectangle-7' ? 'Hidden Rectangle Type 7'
        : type === 'hidden-rectangle-8' ? 'Hidden Rectangle Type 8'
        : type === 'hidden-rectangle-9' ? 'Hidden Rectangle Type 9'
        : layeredEntangled ? 'Layered Entangled Guardians' : pincerTuple ? 'Pincer–Tuple Guardians' : entangled ? 'Entangled Guardians' : doubleDouble ? 'Double Double' : type === 'double-guardian' ? 'Double Guardian'
        : type === 3 ? type3Label(family)
        : type === 'extended-1' ? 'Extended Unique Rectangle Type 1'
        : type === 'extended-2-5' ? 'Extended Unique Rectangle Type 2 | 5'
        : type === 'extended-4' ? 'Extended Unique Rectangle Type 4'
        : type === 'extended-6' ? 'Extended Unique Rectangle Type 6'
        : type === 'extended-7' ? 'Hidden Extended Unique Rectangle (Type 7)'
        : type === 'extended-8' ? 'External Extended Unique Rectangle (Type 8)'
        : type === 2 ? 'Unique Rectangle Type 2 | 5'
        : type === 'extended-9' ? 'Extended Unique Rectangle Type 9'
        : type === 8 ? 'External Unique Rectangle (Type 8)'
        : type === 7 ? 'Hidden Unique Rectangle (Type 7)'
        : `Unique Rectangle Type ${type}`;
      const candidateGrid = state.candidates.map(values => [...(values || [])]);
      const searchedGridKey = candidateGridKey(candidateGrid);
      const fixedGrid = [...(state.grid || [])];
      const fixedGridKey = JSON.stringify(fixedGrid);
      const startedEpoch = reportEpoch;
      actions.setStatus(`Searching ${label}...`);
      actions.scheduleSearch(async () => {
        try {
          const operation = type === 'hidden-rectangle-1' ? 'hidden-rectangle-type-1'
            : type === 'hidden-rectangle-2-5' ? 'hidden-rectangle-type-2-5'
            : type === 'hidden-rectangle-3' ? `hidden-rectangle-type-3-${family}`
            : type === 'hidden-rectangle-4' ? 'hidden-rectangle-type-4'
            : type === 'hidden-rectangle-6' ? 'hidden-rectangle-type-6'
            : type === 'hidden-rectangle-7' ? 'hidden-rectangle-type-7'
            : type === 'hidden-rectangle-8' ? 'hidden-rectangle-type-8'
            : type === 'hidden-rectangle-9' ? 'hidden-rectangle-type-9'
            : layeredEntangled ? 'uniqueness-layered-entangled-guardians'
            : pincerTuple ? 'uniqueness-entangled-guardians'
            : entangled ? 'uniqueness-entangled-guardians'
            : doubleDouble ? 'uniqueness-double-double' : type === 'double-guardian' ? 'uniqueness-double-guardian'
            : type === 'extended-1' ? 'uniqueness-extended-type-1'
            : type === 'extended-2-5' ? 'uniqueness-extended-type-2-5'
            : type === 1 ? 'uniqueness'
            : type === 2 ? 'uniqueness-type-2-5'
              : type === 4 ? 'uniqueness-type-4'
                : type === 'extended-4' ? 'uniqueness-extended-type-4'
                : type === 'extended-6' ? 'uniqueness-extended-type-6'
                : type === 'extended-7' ? 'uniqueness-extended-type-7'
                : type === 'extended-8' ? 'uniqueness-extended-type-8'
                : type === 'extended-9' ? 'uniqueness-extended-type-9'
                : type === 6 ? 'uniqueness-type-6'
                : type === 7 ? 'uniqueness-type-7'
                : type === 8 ? 'uniqueness-type-8'
                : type === 9 ? 'uniqueness-type-9'
              : family === 'extended-3' ? 'uniqueness-extended-type-3'
              : family === 'extended-3-xz' ? 'uniqueness-extended-type-3-xz'
              : family === 'extended-3-xy' ? 'uniqueness-extended-type-3-xy'
              : family === 'extended-3-chain' ? 'uniqueness-extended-type-3-chain'
              : family === '3b' ? 'uniqueness-type-3-xz'
                : family === '3c' ? 'uniqueness-type-3-xy'
                  : family === '3d' ? 'uniqueness-type-3-chain' : 'uniqueness-type-3';
          const report = await actions.runSearchWorker(operation, {
            candidateGrid, ...(type === 'double-guardian' ? { grid: fixedGrid } : {}),
          });
          if (reportEpoch !== startedEpoch) return;
          if (candidateGridKey() !== searchedGridKey || JSON.stringify(state.grid || []) !== fixedGridKey) {
            actions.setStatus(`${label} finished after the candidate grid changed; its result was not displayed.`, 'warn');
            return;
          }
          const records = operation === 'uniqueness-double-guardian'
            ? groupDoubleGuardianTrades(report.results || [])
            : pincerTuple ? (report.results || []).filter(record => record.tuplePincer)
              : (report.results || []);
          if (layeredEntangled) {
            const priority = record => record.layered?.proof.threeLayers ? 2 : Number(Boolean(record.layered?.proof.seatChoices));
            records.sort((a, b) => priority(b) - priority(a));
          }
          const gridReport = { ...report, results: records, candidateGridKey: searchedGridKey, fixedGridKey, searchLabel: label };
          if (type !== 'double-guardian') rememberProofs(records, candidateGrid, fixedGrid);
          const hiddenReportKey = type === 'hidden-rectangle-3' ? type + '-' + family : type;
          if (isHiddenRectangle(type)) hiddenRectangleReports.set(hiddenReportKey, gridReport);
          else if (type === 'extended-1') state.extendedType1Report = gridReport;
          else if (type === 'extended-2-5') state.extendedType2Report = gridReport;
          else if (type === 1) state.report = gridReport;
          else if (type === 2) state.type2Report = gridReport;
          else if (type === 4) state.type4Report = gridReport;
          else if (type === 'extended-4') state.extendedType4Report = gridReport;
          else if (type === 'extended-6') state.extendedType6Report = gridReport;
          else if (type === 'extended-7') state.extendedType7Report = gridReport;
          else if (type === 'extended-8') state.extendedType8Report = gridReport;
          else if (type === 'extended-9') state.extendedType9Report = gridReport;
          else if (type === 6) state.type6Report = gridReport;
          else if (type === 7) state.type7Report = gridReport;
          else if (type === 'double-guardian') state.doubleGuardianReport = gridReport;
          else if (type === 8) state.type8Report = gridReport;
          else if (type === 9) state.type9Report = gridReport;
          else if (family === 'extended-3') state.extendedType3Report = gridReport;
          else if (family === 'extended-3-xz') state.extendedType3XzReport = gridReport;
          else if (family === 'extended-3-xy') state.extendedType3XyReport = gridReport;
          else if (family === 'extended-3-chain') state.extendedType3ChainReport = gridReport;
          else if (family === '3b') state.type3XzReport = gridReport;
          else if (family === '3c') state.type3XyReport = gridReport;
          else if (family === '3d') state.type3ChainReport = gridReport;
          else state.type3Report = gridReport;
          if (records.length) {
            const firstType = String(type).startsWith('extended-') ? type : records[0].type || type;
            state.activeType = firstType;
            if (type === 'extended-1') state.selectedExtendedType1Index = 0;
            else if (type === 'extended-2-5') state.selectedExtendedType2Index = 0;
            else if (firstType === 1) state.selectedIndex = 0;
            else if (firstType === 2) state.selectedType2Index = 0;
            else if (firstType === 5) state.selectedType5Index = 0;
            else if (type === 4) state.selectedType4Index = 0;
            else if (type === 'extended-4') state.selectedExtendedType4Index = 0;
            else if (type === 'extended-6') state.selectedExtendedType6Index = 0;
            else if (type === 'extended-7') state.selectedExtendedType7Index = 0;
            else if (type === 'extended-8') state.selectedExtendedType8Index = 0;
            else if (type === 'extended-9') state.selectedExtendedType9Index = 0;
            else if (type === 6) state.selectedType6Index = 0;
            else if (type === 7) state.selectedType7Index = 0;
            else if (firstType === 'double-guardian') state.selectedDoubleGuardianIndex = 0;
            else if (firstType === 8) state.selectedType8Index = 0;
            else if (firstType === 9) state.selectedType9Index = 0;
            else if (type === 3) state.selectedType3Index = 0;
            state.activeStep = stepFromResult(records[0], firstType, family);
            actions.renderBoard();
          }
          render();
          actions.openReportPanel(resultElement(type, family));
          actions.setStatus(
            report.unsupportedVariants?.length
              ? `${label} is unavailable for the selected variants.`
              : !records.length && report.unsupportedClasses?.length
                ? `${label} found no certified chain; explicit Guardian atoms are not exposed for ${report.unsupportedClasses.join(', ')}.`
              : records.length
                ? `${label} found ${records.length} result${records.length === 1 ? '' : 's'}.`
                : `${label} found no results.`,
            records.length ? 'ok' : 'warn',
          );
        } catch (error) {
          if (reportEpoch !== startedEpoch || actions.isSearchCancelled(error)) return;
          if (isHiddenRectangle(type)) hiddenRectangleReports.delete(type === 'hidden-rectangle-3' ? type + '-' + family : type);
          else if (type === 'extended-1') state.extendedType1Report = null;
          else if (type === 'extended-2-5') state.extendedType2Report = null;
          else if (type === 1) state.report = null;
          else if (type === 2) state.type2Report = null;
          else if (type === 4) state.type4Report = null;
          else if (type === 'extended-4') state.extendedType4Report = null;
          else if (type === 'extended-6') state.extendedType6Report = null;
          else if (type === 'extended-7') state.extendedType7Report = null;
          else if (type === 'extended-8') state.extendedType8Report = null;
          else if (type === 'extended-9') state.extendedType9Report = null;
          else if (type === 6) state.type6Report = null;
          else if (type === 7) state.type7Report = null;
          else if (type === 'double-guardian') state.doubleGuardianReport = null;
          else if (type === 8) state.type8Report = null;
          else if (type === 9) state.type9Report = null;
          else if (family === 'extended-3') state.extendedType3Report = null;
          else if (family === 'extended-3-xz') state.extendedType3XzReport = null;
          else if (family === 'extended-3-xy') state.extendedType3XyReport = null;
          else if (family === 'extended-3-chain') state.extendedType3ChainReport = null;
          else if (family === '3b') state.type3XzReport = null;
          else if (family === '3c') state.type3XyReport = null;
          else if (family === '3d') state.type3ChainReport = null;
          else state.type3Report = null;
          render();
          actions.setStatus(`Could not search ${label}: ${error.message || error}`, 'warn');
        } finally {
          actions.setBusy(false, searchToken);
        }
      }, 0);
    }

    function runAvoidable(type, event) {
      event?.preventDefault?.(); event?.stopPropagation?.();
      const candidateGrid = state.candidates.map(values => [...(values || [])]);
      const searchedGridKey = candidateGridKey(candidateGrid);
      const fixedGrid = [...(state.grid || [])];
      const startedEpoch = reportEpoch;
      const searchToken = actions.setBusy(true);
      const extendedAvoidable = type.startsWith('avoidable-extended-');
      const hiddenAvoidable = type.startsWith('avoidable-hidden-');
      const label = type === 'avoidable-hidden-1' ? 'Avoidable Hidden Rectangle Type 1.1'
        : type === 'avoidable-hidden-2-5' ? 'Avoidable Hidden Rectangle Type 2.1 | 5.1'
        : type.startsWith('avoidable-hidden-3-') ? 'Avoidable Hidden Rectangle Type 3.1 ' + type.slice('avoidable-hidden-3-'.length).toUpperCase()
        : type === 'avoidable-hidden-4' ? 'Avoidable Hidden Rectangle Type 4.1'
        : type === 'avoidable-hidden-6' ? 'Avoidable Hidden Rectangle Type 6.1'
        : type === 'avoidable-hidden-7' ? 'Avoidable Hidden Rectangle Type 7.1'
        : type === 'avoidable-hidden-8' ? 'Avoidable Hidden Rectangle Type 8.1'
        : type === 'avoidable-hidden-9' ? 'Avoidable Hidden Rectangle Type 9.1'
        : type === 'avoidable-extended-1' ? 'Avoidable Extended Unique Rectangle Type 1.1'
        : type === 'avoidable-extended-2-5' ? 'Avoidable Extended Unique Rectangle Type 2.1 | 5.1'
        : type === 'avoidable-extended-3-als' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS'
          : type === 'avoidable-extended-3-xz' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-XZ'
            : type === 'avoidable-extended-3-xy' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-XY'
              : type === 'avoidable-extended-3-chain' ? 'Avoidable Extended Unique Rectangle Type 3.1 - ALS-Chain'
                : type === 'avoidable-extended-4' ? 'Avoidable Extended Unique Rectangle Type 4.1'
                  : type === 'avoidable-extended-6' ? 'Avoidable Extended Unique Rectangle Type 6.1'
                    : type === 'avoidable-extended-7' ? 'Avoidable Extended Unique Rectangle Type 7.1'
                      : type === 'avoidable-extended-8' ? 'Avoidable Extended Unique Rectangle Type 8.1'
                        : type === 'avoidable-extended-9' ? 'Avoidable Extended Unique Rectangle Type 9.1'
        : type === 'avoidable-1' ? 'Avoidable Unique Rectangle Type 1.1'
        : type === 'avoidable-2' ? 'Avoidable Unique Rectangle Type 2.1 | 5.1'
          : type === 'avoidable-4' ? 'Avoidable Unique Rectangle Type 4.1'
            : type === 'avoidable-6' ? 'Avoidable Unique Rectangle Type 6.1'
              : type === 'avoidable-7' ? 'Avoidable Unique Rectangle Type 7.1'
                : type === 'avoidable-8' ? 'Avoidable Unique Rectangle Type 8.1'
                : type === 'avoidable-9' ? 'Avoidable Unique Rectangle Type 9.1'
            : 'Avoidable Unique Rectangle Type 3.1 ' + ({'avoidable-3-als':'ALS','avoidable-3-xz':'ALS-XZ','avoidable-3-xy':'ALS-XY','avoidable-3-chain':'ALS-Chain','avoidable-3':'pseudo-cell'}[type] || 'ALS');
      actions.setStatus('Searching ' + label + '...');
      actions.scheduleSearch(async () => {
        try {
          const operation = type === 'avoidable-hidden-1' ? 'avoidable-hidden-rectangle-type-1'
            : type === 'avoidable-hidden-2-5' ? 'avoidable-hidden-rectangle-type-2-5'
            : type.startsWith('avoidable-hidden-3-') ? 'avoidable-hidden-rectangle-type-3-' + type.slice('avoidable-hidden-3-'.length)
            : type === 'avoidable-hidden-4' ? 'avoidable-hidden-rectangle-type-4'
            : type === 'avoidable-hidden-6' ? 'avoidable-hidden-rectangle-type-6'
            : type === 'avoidable-hidden-7' ? 'avoidable-hidden-rectangle-type-7'
            : type === 'avoidable-hidden-8' ? 'avoidable-hidden-rectangle-type-8'
            : type === 'avoidable-hidden-9' ? 'avoidable-hidden-rectangle-type-9'
            : type === 'avoidable-extended-1' ? 'avoidable-extended-uniqueness-type-1'
            : type === 'avoidable-extended-2-5' ? 'avoidable-extended-uniqueness-type-2-5'
            : type.startsWith('avoidable-extended-3-') ? 'avoidable-extended-uniqueness-type-3-' + type.slice('avoidable-extended-3-'.length)
            : type === 'avoidable-extended-4' ? 'avoidable-extended-uniqueness-type-4'
            : type === 'avoidable-extended-6' ? 'avoidable-extended-uniqueness-type-6'
            : type === 'avoidable-extended-7' ? 'avoidable-extended-uniqueness-type-7'
            : type === 'avoidable-extended-8' ? 'avoidable-extended-uniqueness-type-8'
            : type === 'avoidable-extended-9' ? 'avoidable-extended-uniqueness-type-9'
            : type === 'avoidable-1' ? 'avoidable-uniqueness-type-1'
            : type === 'avoidable-2' ? 'avoidable-uniqueness-type-2-5'
              : type === 'avoidable-3' ? 'avoidable-uniqueness-type-3'
                : type === 'avoidable-4' ? 'avoidable-uniqueness-type-4'
                : type === 'avoidable-6' ? 'avoidable-uniqueness-type-6'
                : type === 'avoidable-7' ? 'avoidable-uniqueness-type-7'
                : type === 'avoidable-8' ? 'avoidable-uniqueness-type-8'
                : type === 'avoidable-9' ? 'avoidable-uniqueness-type-9'
                : 'avoidable-uniqueness-type-3-' + type.slice('avoidable-3-'.length);
          const report = await actions.runSearchWorker(operation, {
            candidateGrid, grid: fixedGrid, givens: [...(state.originalGivens || [])],
          });
          if (reportEpoch !== startedEpoch || candidateGridKey() !== searchedGridKey
            || JSON.stringify(state.grid || []) !== JSON.stringify(fixedGrid)) return;
          const previousReport = avoidableRectangleReports.get(type);
          const previousSelected = previousReport?.results?.includes(state.activeStep?.avoidableRecord);
          avoidableRectangleReports.set(type, report);
          rememberProofs(report.results || [], candidateGrid, fixedGrid);
          if (report.results?.length) {
            const record = report.results[0];
            state.activeStep = { tech: record.tech, name: record.classification, desc: avoidableDescription(record),
              at: record.cells, digits: record.digits,
              uniquenessStrongLinks: avoidableStrongLinks(record),
              elim: { items: core.eliminationItems({ items: record.eliminations || [] }, state.candidates) },
              avoidableRecord: record };
            actions.renderBoard();
          } else if (previousSelected) {
            state.activeStep = null;
            actions.renderBoard();
          }
          renderAvoidable(hiddenAvoidable ? 'ahr' : extendedAvoidable ? 'eur' : 'ur');
          actions.openReportPanel(hiddenAvoidable ? elements.avoidableHiddenResults
            : extendedAvoidable ? elements.avoidableEurResults : elements.avoidableUrResults);
          actions.setStatus(label + ' found ' + (report.results?.length || 0) + ' result' + (report.results?.length === 1 ? '' : 's') + '.', report.results?.length ? 'ok' : 'warn');
        } catch (error) {
          if (reportEpoch !== startedEpoch || actions.isSearchCancelled(error)) return;
          avoidableRectangleReports.delete(type);
          renderAvoidable(hiddenAvoidable ? 'ahr' : extendedAvoidable ? 'eur' : 'ur');
          actions.setStatus('Could not search ' + label + ': ' + (error.message || error), 'warn');
        } finally { actions.setBusy(false, searchToken); }
      }, 0);
    }

    elements.button.addEventListener('click', event => run(1, event));
    elements.extendedType1Button?.addEventListener('click', event => run('extended-1', event));
    elements.extendedType2Button?.addEventListener('click', event => run('extended-2-5', event));
    elements.extendedType3Button?.addEventListener('click', event => run(3, event, 'extended-3'));
    elements.extendedType3XzButton?.addEventListener('click', event => run(3, event, 'extended-3-xz'));
    elements.extendedType3XyButton?.addEventListener('click', event => run(3, event, 'extended-3-xy'));
    elements.extendedType3ChainButton?.addEventListener('click', event => run(3, event, 'extended-3-chain'));
    elements.type2Button.addEventListener('click', event => run(2, event));
    elements.type4Button?.addEventListener('click', event => run(4, event));
    elements.extendedType4Button?.addEventListener('click', event => run('extended-4', event));
    elements.extendedType6Button?.addEventListener('click', event => run('extended-6', event));
    elements.extendedType7Button?.addEventListener('click', event => run('extended-7', event));
    elements.extendedType8Button?.addEventListener('click', event => run('extended-8', event));
    elements.extendedType9Button?.addEventListener('click', event => run('extended-9', event));
    elements.type6Button?.addEventListener('click', event => run(6, event));
    elements.type7Button?.addEventListener('click', event => run(7, event));
    elements.type8Button?.addEventListener('click', event => run(8, event));
    elements.hiddenRectangleType1Button?.addEventListener('click', event => run('hidden-rectangle-1', event));
    elements.hiddenRectangleType25Button?.addEventListener('click', event => run('hidden-rectangle-2-5', event));
    for (const [mode, button] of Object.entries(elements.hiddenRectangleType3Buttons || {})) {
      button?.addEventListener('click', event => run('hidden-rectangle-3', event, mode));
    }
    elements.hiddenRectangleType4Button?.addEventListener('click', event => run('hidden-rectangle-4', event));
    elements.hiddenRectangleType6Button?.addEventListener('click', event => run('hidden-rectangle-6', event));
    elements.hiddenRectangleType7Button?.addEventListener('click', event => run('hidden-rectangle-7', event));
    elements.hiddenRectangleType8Button?.addEventListener('click', event => run('hidden-rectangle-8', event));
    elements.hiddenRectangleType9Button?.addEventListener('click', event => run('hidden-rectangle-9', event));
    elements.doubleGuardianButton?.addEventListener('click', event => run('double-guardian', event));
    elements.doubleDoubleButton?.addEventListener('click', event => run('double-guardian', event, 'double-double'));
    elements.entangledGuardiansButton?.addEventListener('click', event => run('double-guardian', event, 'entangled-guardians'));
    elements.layeredEntangledButton?.addEventListener('click', event => run('double-guardian', event, 'layered-entangled'));
    elements.pincerTupleButton?.addEventListener('click', event => run('double-guardian', event, 'pincer-tuple'));
    elements.type9Button?.addEventListener('click', event => run(9, event));
    elements.type3Button.addEventListener('click', event => run(3, event, '3a'));
    elements.type3XzButton.addEventListener('click', event => run(3, event, '3b'));
    elements.type3XyButton?.addEventListener('click', event => run(3, event, '3c'));
    elements.type3ChainButton?.addEventListener('click', event => run(3, event, '3d'));
    elements.avoidableUrType1Button?.addEventListener('click', event => runAvoidable('avoidable-1', event));
    elements.avoidableHiddenType1Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-1', event));
    elements.avoidableHiddenType25Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-2-5', event));
    elements.avoidableHiddenType3AhsButton?.addEventListener('click', event => runAvoidable('avoidable-hidden-3-ahs', event));
    elements.avoidableHiddenType3XzButton?.addEventListener('click', event => runAvoidable('avoidable-hidden-3-xz', event));
    elements.avoidableHiddenType3XyButton?.addEventListener('click', event => runAvoidable('avoidable-hidden-3-xy', event));
    elements.avoidableHiddenType3ChainButton?.addEventListener('click', event => runAvoidable('avoidable-hidden-3-chain', event));
    elements.avoidableHiddenType4Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-4', event));
    elements.avoidableHiddenType6Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-6', event));
    elements.avoidableHiddenType7Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-7', event));
    elements.avoidableHiddenType8Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-8', event));
    elements.avoidableHiddenType9Button?.addEventListener('click', event => runAvoidable('avoidable-hidden-9', event));
    elements.avoidableUrType2Button?.addEventListener('click', event => runAvoidable('avoidable-2', event));
    elements.avoidableUrType3AlsButton?.addEventListener('click', event => runAvoidable('avoidable-3-als', event));
    elements.avoidableUrType3SubsetButton?.addEventListener('click', event => runAvoidable('avoidable-3', event));
    elements.avoidableUrType3XzButton?.addEventListener('click', event => runAvoidable('avoidable-3-xz', event));
    elements.avoidableUrType3XyButton?.addEventListener('click', event => runAvoidable('avoidable-3-xy', event));
    elements.avoidableUrType3ChainButton?.addEventListener('click', event => runAvoidable('avoidable-3-chain', event));
    elements.avoidableUrType4Button?.addEventListener('click', event => runAvoidable('avoidable-4', event));
    elements.avoidableUrType6Button?.addEventListener('click', event => runAvoidable('avoidable-6', event));
    elements.avoidableUrType7Button?.addEventListener('click', event => runAvoidable('avoidable-7', event));
    elements.avoidableUrType8Button?.addEventListener('click', event => runAvoidable('avoidable-8', event));
    elements.avoidableUrType9Button?.addEventListener('click', event => runAvoidable('avoidable-9', event));
    elements.avoidableEurType1Button?.addEventListener('click', event => runAvoidable('avoidable-extended-1', event));
    elements.avoidableEurType2Button?.addEventListener('click', event => runAvoidable('avoidable-extended-2-5', event));
    elements.avoidableEurType3AlsButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-als', event));
    elements.avoidableEurType3XzButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-xz', event));
    elements.avoidableEurType3XyButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-xy', event));
    elements.avoidableEurType3ChainButton?.addEventListener('click', event => runAvoidable('avoidable-extended-3-chain', event));
    elements.avoidableEurType4Button?.addEventListener('click', event => runAvoidable('avoidable-extended-4', event));
    elements.avoidableEurType6Button?.addEventListener('click', event => runAvoidable('avoidable-extended-6', event));
    elements.avoidableEurType7Button?.addEventListener('click', event => runAvoidable('avoidable-extended-7', event));
    elements.avoidableEurType8Button?.addEventListener('click', event => runAvoidable('avoidable-extended-8', event));
    elements.avoidableEurType9Button?.addEventListener('click', event => runAvoidable('avoidable-extended-9', event));
    function bindType3Menu(toggle, menu) {
      if (!toggle || !menu) return;
      toggle.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        menu.hidden = !menu.hidden;
        toggle.setAttribute('aria-expanded', String(!menu.hidden));
      });
      menu.addEventListener('click', event => event.stopPropagation());
    }
    bindType3Menu(elements.type3MenuToggle, elements.type3Menu);
    bindType3Menu(elements.hiddenRectangleType3MenuToggle, elements.hiddenRectangleType3Menu);
    bindType3Menu(elements.avoidableHiddenType3MenuToggle, elements.avoidableHiddenType3Menu);
    bindType3Menu(elements.avoidableEurType3MenuToggle, elements.avoidableEurType3Menu);
    bindType3Menu(elements.extendedType3MenuToggle, elements.extendedType3Menu);
    bindType3Menu(elements.avoidableUrType3MenuToggle, elements.avoidableUrType3Menu);
    return { run, render, resetRectangleReports };
  }

  app.uniquenessSearch = { create, doubleGuardianStep, groupDoubleGuardianTrades, tupleBranchFacts, appendTupleProof,
    type9Step, type9Proofs, appendType9ProofOptions, type8ForcingProof, hiddenRectangleStep };
})(window);
