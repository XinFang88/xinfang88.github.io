"""PJM five-bus economic dispatch and DC optimal power flow.

Install: python3 -m pip install numpy scipy
Run:     python3 pjm_five_bus_dispatch.py
"""

import numpy as np
from scipy.optimize import linprog


# 1. Parameters for one hour. Edit these tables to try a new case.
BASE_MVA = 100.0
LOAD_MW = {"A": 0, "B": 450, "C": 450, "D": 450, "E": 0}

# Unit, bus, Pmin (MW), Pmax (MW), bid ($/MWh).
# W1 and W2 are fixed forecasts because Pmin equals Pmax.
GENERATORS = [
    ("G1", "A",   0, 110, 14),
    ("G2", "A",   0, 100, 15),
    ("G3", "C",   0, 520, 30),
    ("G4", "D",   0, 200, 35),
    ("G5", "E",   0, 600, 10),
    ("W1", "B", 300, 300,  0),
    ("W2", "C", 300, 300,  0),
]

# From bus, to bus, reactance (p.u.), limit (MW), in service.
# None means no flow limit. False removes the line from the network.
LINES = [
    ("A", "B", 0.0281, None, True),
    ("A", "D", 0.0304,  400, True),
    ("A", "E", 0.0064, None, True),
    ("B", "C", 0.0108, None, True),
    ("C", "D", 0.0297, None, True),
    ("D", "E", 0.0297,  240, True),
]


def solve_lp(cost, a_eq, b_eq, bounds, name):
    """Minimize cost @ x subject to a_eq @ x = b_eq and the bounds."""
    result = linprog(cost, A_eq=a_eq, b_eq=b_eq, bounds=bounds, method="highs")
    if not result.success:
        raise SystemExit(f"{name}: {result.message}")
    return result


def economic_dispatch(load, units):
    # 2. Plain ED: x contains only generator outputs P_g.
    bids = [bid for _, _, _, _, bid in units]
    bounds = [(pmin, pmax) for _, _, pmin, pmax, _ in units]
    # The single balance equation is sum(P_g) = total demand.
    return solve_lp(bids, [[1.0] * len(units)], [sum(load.values())], bounds, "ED")


def reference_buses(buses, lines):
    """Choose one zero-angle reference for each connected island."""
    neighbors = {bus: [] for bus in buses}
    for start, end, _, _, _ in lines:
        neighbors[start].append(end)
        neighbors[end].append(start)
    seen = set()
    for bus in buses:
        if bus not in seen:
            yield bus
            seen.add(bus)
            pending = [bus]
            while pending:
                for neighbor in neighbors[pending.pop()]:
                    if neighbor not in seen:
                        seen.add(neighbor)
                        pending.append(neighbor)


def dc_optimal_power_flow(load, units, lines, base_mva):
    # 3. DC OPF: x = [P_g (MW), theta_i (rad), F_ij (MW)].
    buses = tuple(load)
    bus_index = {bus: i for i, bus in enumerate(buses)}
    active = [line for line in lines if line[4]]
    ng, nb, nl = len(units), len(buses), len(active)
    angle_start, flow_start = ng, ng + nb
    nvar = ng + nb + nl

    # Only the generator outputs enter the objective, sum(bid_g * P_g).
    cost = np.zeros(nvar)
    cost[:ng] = [bid for _, _, _, _, bid in units]

    # Equalities: one row per bus, followed by one row per active line.
    a_eq = np.zeros((nb + nl, nvar))
    b_eq = np.zeros(nb + nl)
    b_eq[:nb] = [load[bus] for bus in buses]
    for g, (_, bus, _, _, _) in enumerate(units):
        a_eq[bus_index[bus], g] = 1.0

    for k, (start, end, reactance, _, _) in enumerate(active):
        i, j = bus_index[start], bus_index[end]
        f_col = flow_start + k
        # Bus balance: generation - outgoing flow + incoming flow = load.
        a_eq[i, f_col] = -1.0
        a_eq[j, f_col] = 1.0

        # Line physics: F_ij - (base_mva / X_ij) * (theta_i - theta_j) = 0.
        susceptance = base_mva / reactance
        a_eq[nb + k, f_col] = 1.0
        a_eq[nb + k, angle_start + i] = -susceptance
        a_eq[nb + k, angle_start + j] = susceptance

    # Bounds: Pmin <= P_g <= Pmax, one reference angle per island,
    # and -limit <= F_ij <= limit where a limit is specified.
    references = set(reference_buses(buses, active))
    bounds = [(pmin, pmax) for _, _, pmin, pmax, _ in units]
    bounds += [(0.0, 0.0) if bus in references else (None, None) for bus in buses]
    bounds += [
        (None, None) if limit is None else (-limit, limit)
        for _, _, _, limit, _ in active
    ]

    result = solve_lp(cost, a_eq, b_eq, bounds, "DC OPF")
    # The load is on the right-hand side, so these duals are the LMPs.
    lmp = result.eqlin.marginals[:nb].copy()
    lmp[~a_eq[:nb].any(axis=1)] = np.nan  # No price at an unused, isolated bus.
    return result, result.x[:ng], result.x[flow_start:], lmp, active


def main():
    # 4. Solve both models and compare results.
    ed = economic_dispatch(LOAD_MW, GENERATORS)
    opf, dispatch, flows, lmp, active = dc_optimal_power_flow(
        LOAD_MW, GENERATORS, LINES, BASE_MVA
    )
    print(f"Load: {sum(LOAD_MW.values()):,.0f} MW")
    print(f"ED cost:     ${ed.fun:,.2f}/h")
    print(f"DC OPF cost: ${opf.fun:,.2f}/h")
    print("\nUnit  Bus    ED (MW)  DC OPF (MW)")
    for g, (name, bus, _, _, _) in enumerate(GENERATORS):
        print(f"{name:<5} {bus:<3} {ed.x[g]:>10.2f} {dispatch[g]:>12.2f}")

    print("\nLine     Flow (MW)   Limit (MW)")
    for (start, end, _, limit, _), flow in zip(active, flows):
        rating = "None" if limit is None else f"{limit:.2f}"
        print(f"{start}-{end} {flow:>13.2f} {rating:>12}")
    print("\nBus   LMP ($/MWh)")
    for bus, price in zip(LOAD_MW, lmp):
        label = "N/A" if np.isnan(price) else f"{price:.2f}"
        print(f"{bus:<4} {label:>10}")


if __name__ == "__main__":
    main()
