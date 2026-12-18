#!/usr/bin/env python3
"""Author typed text+LaTeX solutions for JEE Main 2025-04-02 S1 (ALLEN/ExamSIDE-matched)."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "seed" / "reports" / "fix_2025_apr2_s1_solutions_data.json"

S: dict[int, str] = {}

S[1] = r"""Correct option: (A)-(IV), (B)-(I), (C)-(II), (D)-(III) (B).

$[\eta]=[\mathrm{ML}^{-1}\mathrm{T}^{-1}]$ (IV);
intensity $[I]=[\mathrm{ML}^{0}\mathrm{T}^{-3}]$ (I);
pressure gradient $=[\mathrm{ML}^{-2}\mathrm{T}^{-2}]$ (II);
compressibility $=[\mathrm{M}^{-1}\mathrm{LT}^{2}]$ (III)."""

S[2] = r"""Correct option: Energy density (D).

$[a]=[PV^{2}]=[\mathrm{ML}^{5}\mathrm{T}^{-2}]$, $[b]=[V]=[\mathrm{L}^{3}]$.
$[ab^{-2}]=[\mathrm{ML}^{-1}\mathrm{T}^{-2}]$, same as energy density."""

S[3] = r"""Correct option: $112.5\,\mathrm{m}$ (B).

Across-river component $=27\cos 60^{\circ}=13.5\,\mathrm{km\,h^{-1}}$.
Width $=13.5\cdot\dfrac{5}{18}\cdot 30=112.5\,\mathrm{m}$."""

S[4] = r"""Correct option: $20\,\mathrm{rad\,s^{-1}}$ (A).

$W=Fs=20\,\mathrm{J}=\tfrac12 I\omega^{2}$, $I=MR^{2}=0.1\Rightarrow\omega=20\,\mathrm{rad\,s^{-1}}$."""

S[5] = r"""Correct option: $10\,\mathrm{N}$ (C).

Equilibrium about O: $\tau_{O}=10\ell-F\ell=0\Rightarrow F=10\,\mathrm{N}$."""

S[6] = r"""Correct option: $\alpha/4$ (B).

$\alpha=ML^{2}/12$. Each half about the cross centre: $I_{\mathrm{half}}=\alpha/16$;
$I'=2\cdot\alpha/16=\alpha/4$."""

S[7] = r"""Correct option: The molar heat capacity is zero (C).

Adiabatic: $\mathrm{d}Q=0\Rightarrow C=0$, and $\mathrm{d}U=-\mathrm{d}W$."""

S[8] = r"""Correct option: $175$ (A).

Resultant amplitude $A=7\,\mathrm{cm}$, $\omega=5$:
$a_{\max}=A\omega^{2}=175\,\mathrm{cm\,s^{-2}}=175\times 10^{-2}\,\mathrm{m\,s^{-2}}$."""

S[9] = r"""Correct option: $\dfrac{3\sigma q}{2\epsilon_{0}}$ (B).

Mid-gap field between conducting plates $+\sigma$ and $-2\sigma$ is $\dfrac{3\sigma}{2\epsilon_{0}}$;
$F=qE=\dfrac{3\sigma q}{2\epsilon_{0}}$."""

S[10] = r"""Correct option: $1.77\,\mathrm{nC\,m^{-2}}$ (D).

At $45^{\circ}$: $q\dfrac{\sigma}{2\epsilon_{0}}=mg\Rightarrow\sigma=\dfrac{2\epsilon_{0}mg}{q}=1.77\,\mathrm{nC\,m^{-2}}$."""

S[11] = r"""Correct option: $\left(\dfrac{d}{4},0,0\right)$ (B).

$\dfrac{kq}{x^{2}}=\dfrac{k(9q)}{(d-x)^{2}}\Rightarrow 3x=d-x\Rightarrow x=d/4$."""

S[12] = r"""Correct option: $87.7\,\mathrm{kJ}$ (C).

$E=VQ=4.2\cdot 5800\times 10^{-3}\cdot 3600\approx 87.7\,\mathrm{kJ}$."""

S[13] = r"""Correct option: $\chi=\dfrac{\mu}{\mu_{0}}-1$ (A).

$\mu_{r}=1+\chi$, $\mu=\mu_{0}\mu_{r}\Rightarrow\chi=\mu/\mu_{0}-1$."""

S[14] = r"""Correct option: $64:125$ (C).

$B_{1}/B_{2}=(R^{2}+x^{2})^{3/2}/R^{3}$ with $x=\tfrac34 R$ gives $64:125$."""

S[15] = r"""Correct option: $0.4\,\mathrm{m}$ to the left of the surface (B).

$\dfrac{1.5}{v}-\dfrac{1}{-0.2}=\dfrac{0.5}{0.4}\Rightarrow v=-0.4\,\mathrm{m}$."""

S[16] = r"""Correct option: $-45^{\circ}$ (B).

With $f=20\,\mathrm{cm}$, the slanted object maps to an image making $\alpha=-45^{\circ}$ with the axis."""

S[17] = r"""Correct option: $\cos^{-1}\!\left(\dfrac{1}{\sqrt{3}}\right)$ (A).

Propagation $\parallel(1,1,1)$: $\cos\alpha=1/\sqrt{3}$."""

S[18] = r"""Correct option: $\dfrac{\sqrt{8m\left(\dfrac{hc}{\lambda}-\phi\right)}}{eB}$ (C).

$K_{\max}=hc/\lambda-\phi$, $r=\sqrt{2mK_{\max}}/(eB)$.
Return hit after a semicircle: $AB=2r=\sqrt{8mK_{\max}}/(eB)$."""

S[19] = r"""Correct option: (A), (B) only (B).

$E=-13.6Z^{2}/n^{2}$: H ground matches He$^{+}$ ($n=2$) and Li$^{2+}$ ($n=3$)."""

S[20] = r"""Correct option: $I_{L}=10\,\mathrm{mA};\ R_{L}=500\,\Omega$ (D).

$(25-5)/400=50\,\mathrm{mA}=5I_{L}\Rightarrow I_{L}=10\,\mathrm{mA}$, $R_{L}=500\,\Omega$."""

S[21] = r"""Correct answer: $10$.

$\dfrac{5x/2}{x/5+\tfrac{3x}{2v_{2}}}=\dfrac{5}{7}\Rightarrow v_{2}=10\,\mathrm{m\,s^{-1}}$."""

S[22] = r"""Correct answer: $25$.

$\varepsilon_{\ell}=\varepsilon_{t}/\eta=5\times 10^{-3}$;
$\tfrac12 Y\varepsilon_{\ell}^{2}=25\times 10^{5}$ (SI)."""

S[23] = r"""Correct answer: $150$.

$F=(\rho_{w}-\rho_{\ell})ghA=500\cdot 10\cdot 3\cdot 10^{-2}=150\,\mathrm{N}$."""

S[24] = r"""Correct answer: $3$.

$\gamma_{A}=\tfrac53$, $f_{B}=8\Rightarrow\gamma_{B}=\tfrac54$; $\gamma_{A}/\gamma_{B}=\tfrac43=1+\tfrac1n\Rightarrow n=3$."""

S[25] = r"""Correct answer: $6$.

$5\lambda/a=\pi/6\Rightarrow a=30\lambda/\pi=6\,\mu\mathrm{m}$ for $\lambda=628\,\mathrm{nm}$."""

S[26] = r"""Correct option: $30$ (A).

Combustion mole counts give empirical formula $\mathrm{CH_{2}O}$, mass $30$."""

S[27] = r"""Correct option: $10.545\,\mathrm{g}$ (C).

$n_{\mathrm{HCl}}=0.19$ (limiting) $\Rightarrow n_{\mathrm{CaCl_{2}}}=0.095$; $m=0.095\cdot 111=10.545\,\mathrm{g}$."""

S[28] = r"""Correct option: (C).

$r_{n}\propto n^{2}$: $r_{6}/r_{4}=36/16\neq 3$, so (C) is incorrect."""

S[29] = r"""Correct option: B only (C).

Electron affinity is irregular across F–Cl–Br–I; the other listed trends are regular."""

S[30] = r"""Correct option: Statement I incorrect, II correct (B).

Metallic radius Ga $<$ Al; ionic $\mathrm{Al}^{3+}<\mathrm{Ga}^{3+}$."""

S[31] = r"""Correct option: Square pyramidal (A).

A$=$Xe, X$=$F, Y$=$O $\Rightarrow\mathrm{XeOF_{4}}$, square pyramidal."""

S[32] = r"""Correct option: $\mathrm{sp^{3}d}$ (D).

Among nonzero-dipole species, $\mathrm{ClF_{3}}$ has the most lone pairs on the central atom with $\mathrm{sp^{3}d}$."""

S[33] = r"""Correct option: Pressure in B before opening is zero (D).

Free expansion into vacuum in a thermostat: $q=W=\Delta U=0$; B starts evacuated."""

S[34] = r"""Correct option: $2.0\times 10^{-2}\,\mathrm{M}\,\mathrm{AB_{2}},\ 2.0\times 10^{-2}\,\mathrm{M}\,\mathrm{XY}$ (C).

Only this mix has ionic product $>K_{\mathrm{sp}}(\mathrm{AY_{2}})=5.2\times 10^{-7}$."""

S[35] = r"""Correct option: $a,c,d,e,h$ aromatic; $b,f,g$ not (D).

Hückel aromatic vs anti-/non-aromatic assignment for the eight structures."""

S[36] = r"""Correct option: II, I (D).

Radical II is secondary propargylic (most stable); radical I on $sp$ carbon is least stable."""

S[37] = r"""Correct option: (D).

$K_{H}$–$T$ curves peak then fall; gas order matches He $>$ N$_2$ $>$ CH$_4$."""

S[38] = r"""Correct option: $600\,\mathrm{mm\,Hg}$, A (D).

$500=\tfrac14\cdot 200+\tfrac34 P_{B}^{\circ}\Rightarrow P_{B}^{\circ}=600$; A is less volatile."""

S[39] = r"""Correct option: Both statements correct (D).

Octahedral high/low spin by $\Delta_{o}$ vs $P$; tetrahedral $\Delta_{t}$ small $\Rightarrow$ low-spin rare."""

S[40] = r"""Correct option: Statement I correct, II incorrect (B).

Vanillin reacts with NaOH (phenol) and Tollens (CHO); no enolizable path for self-aldol."""

S[41] = r"""Correct option: Butan-2-one (C).

$\mathrm{C_{4}H_{9}Br}\to$ alkene $\to$ dibromide $\to$ but-2-yne; hydration $\to$ butan-2-one."""

S[42] = r"""Correct option: $p>q>r>s$ (D).

Hydrolysis: acid chloride $>$ anhydride $>$ ester $>$ amide."""

S[43] = r"""Correct option: $\mathrm{NH_{2}NH_{2}<NH_{3}<EtNH_{2}<Et_{3}N<Et_{2}NH}$ (D).

Aqueous basicity order of the given amines/ammonia/hydrazine."""

S[44] = r"""Correct option: Cysteine dimerizes via free SH (D).

Other statements fail (Ile chirality, glycine inactivity, Asp side-chain COOH)."""

S[45] = r"""Correct option: A, B and C only (C).

Standard ferrocyanide tests for Cu$^{2+}$, Fe$^{3+}$, Zn$^{2+}$; D and E as stated are wrong."""

S[46] = r"""Correct answer: $372$.

Molar mass of (P) is $372\,\mathrm{g\,mol^{-1}}$; $0.1\,\mathrm{mol}=372\times 10^{-1}\,\mathrm{g}$."""

S[47] = r"""Correct answer: $74$.

With $n_{\mathrm{tot}}=0.25$, $x=0.04$ methanol: $K_{p}=0.074=74\times 10^{-3}$."""

S[48] = r"""Correct answer: $6$.

Quinhydrone: $E=E^{\circ}-0.06\,\mathrm{pH}\Rightarrow\mathrm{pH}=5$.
$\mathrm{pH}=7-\tfrac12\mathrm{p}K_{b}-\tfrac12\log(0.01)\Rightarrow\mathrm{p}K_{b}=6$."""

S[49] = r"""Correct answer: $2435$.

Zero-order: slope $=1/(2k)=76.92$.
$[A]_{10}=2.5-10/(153.84)=2.435=2435\times 10^{-3}\,\mathrm{mol\,L^{-1}}$."""

S[50] = r"""Correct answer: $1$.

Co has largest $E^{\circ}(\mathrm{M^{3+}/M^{2+}})$. $[\mathrm{Co(CN)_{6}}]^{4-}$: $t_{2g}^{6}e_{g}^{1}$ $\Rightarrow$ one $e_{g}$ electron."""

S[51] = r"""Correct option: $x^{2}+x-1=0$ (B).

$P_{n}=\alpha^{n}+\beta^{n}$ with given values $\Rightarrow\alpha+\beta=1$, $\alpha\beta=-1$.
Roots $1/\alpha,1/\beta$: $x^{2}+x-1=0$."""

S[52] = r"""Correct option: $\sqrt{5}+1$ (A).

From $|z|=1$ and the given relation, $k=2$. Point $(2,4)$; circle centre $(1,2)$ radius $1$.
Max distance $=\sqrt{5}+1$."""

S[53] = r"""Correct option: $22$ (B).

$v_{3}(50!)=\lfloor 50/3\rfloor+\lfloor 50/9\rfloor+\lfloor 50/27\rfloor=16+5+1=22$."""

S[54] = r"""Correct option: $2520$ (C).

$\dfrac{10!}{5!\,3!\,2!}=2520$ (five $1$s, three $2$s, two $0$s)."""

S[55] = r"""Correct option: $11$ (A).

Odd-term sum condition fixes the common difference; $\sum_{1}^{n}a_{k}=0\Rightarrow n=11$."""

S[56] = r"""Correct option: $210$ (A).

Expression reduces to a binomial in $x^{\pm 1/3}$; independent term $^{10}C_{4}=210$."""

S[57] = r"""Correct option: $8$ (C).

Quadratic in $\cos\theta$ yields two roots; in $[-2\pi,2\pi]$ there are $8$ solutions."""

S[58] = r"""Correct option: $15$ (A).

$60^{\circ}$ focal chord gives $P(3,2\sqrt{3})$; diameter-$PS$ circle touches $y$-axis at $\alpha=\sqrt{3}$, so $5\alpha^{2}=15$."""

S[59] = r"""Correct option: $27$ (D).

$\max(SP\cdot S'P)=18$, $\min=9$; sum $=27$."""

S[60] = r"""Correct option: $16$ (C).

$ae=\sqrt{10}$, $a/e=9/\sqrt{10}\Rightarrow a^{2}=9$, $e^{2}=10/9$, $l=2b^{2}/a=2/3$.
$9(e^{2}+l)=16$."""

S[61] = r"""Correct option: $7$ (A).

Finite limit $\Rightarrow\beta=2$, $\gamma=1$, $\alpha=-4$; $\beta+\gamma-\alpha=7$."""

S[62] = r"""Correct option: Symmetric but neither reflexive nor transitive (B).

$f\,R\,g\Leftrightarrow f(0)=g(1)$ and $f(1)=g(0)$: symmetric, not reflexive/transitive on all of $A$."""

S[63] = r"""Correct option: $16$ (D).

$|A|=2-2a=-4\Rightarrow a=3$.
$\det((a+1)\operatorname{adj}((a-1)A))=4^{3}|3A|^{2}=2^{10}3^{6}$, so $m+n=16$."""

S[64] = r"""Correct option: $\begin{bmatrix}766 & -255\\ 1530 & -509\end{bmatrix}$ (D).

$\alpha\beta=-6$, $\alpha+\beta=1$, $\alpha>0\Rightarrow\alpha=3$, $\beta=-2$. Then $A^{2}=A$, so
$(I+A)^{8}=I+(2^{8}-1)A$ equals (D)."""

S[65] = r"""Correct option: $31$ (B).

$\Delta=\Delta_{x}=0$ give $\alpha=-19/9$, $\beta=6/11$; $22\beta-9\alpha=31$."""

S[66] = r"""Correct option: $-3$ (B).

$f(x)=\sin(x/2)$ after $f'(0)=\tfrac12$. Then $f''(x)=-\tfrac14\sin(x/2)$,
$24f''\!\left(\dfrac{5\pi}{3}\right)=-3$."""

S[67] = r"""Correct option: $37$ (D).

For $a=-\tfrac14$ (from $p^{2}=q$ with local min/max placement), $f(3)=37$."""

S[68] = r"""Correct option: $\dfrac{1}{\sqrt{155}}(7\hat{\imath}+9\hat{\jmath}+5\hat{k})$ (C).

Equal projections on the three given vectors fix the direction of $\vec a$; the unit vector is (C)."""

S[69] = r"""Correct option: $\sqrt{110}$ (C).

De Gua: $[\mathrm{ar}(\triangle BCD)]^{2}=5^{2}+6^{2}+7^{2}=110$."""

S[70] = r"""Correct option: $2m-5\sqrt{21}\,n=0$ (B).

Foot from $P$: $PM=\sqrt{21}$, $QR=5$, area $=\dfrac{5\sqrt{21}}{2}=\dfrac{m}{n}$."""

S[71] = r"""Correct answer: $768$.

Centres on the $x$-axis; solving with $(-9,4)$ and the pair of tangents yields $|r_{1}^{2}-r_{2}^{2}|=768$."""

S[72] = r"""Correct answer: $8$.

GIF of $e^{1-x}$ on $[0,e^{3}]$: value $2$ on $[0,1-\ln 2]$, $1$ on $(1-\ln 2,1]$, else $0$.
Integral $=2-\ln 2=\alpha-\ln 2\Rightarrow\alpha=2$, $\alpha^{3}=8$."""

S[73] = r"""Correct answer: $22$.

Area $=\dfrac{80\sqrt{2}}{6}-16$; $\alpha=6$, $\beta=16$, $\alpha+\beta=22$."""

S[74] = r"""Correct answer: $36$.

$f''=f$, $f$ odd, $f'(0)=3\Rightarrow f(x)=3\sinh x$.
$9f(\ln 3)=36$."""

S[75] = r"""Correct answer: $4949$.

Integer-ratio increasing GPs: $18$ triples; $^{40}C_{3}=9880$;
$P=\dfrac{18}{9880}=\dfrac{9}{4940}$, so $m+n=4949$."""


def main() -> None:
    missing = [i for i in range(1, 76) if i not in S]
    if missing:
        raise SystemExit(f"missing solutions: {missing}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({str(k): S[k] for k in range(1, 76)}, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {OUT} ({len(S)} solutions)")


if __name__ == "__main__":
    main()
