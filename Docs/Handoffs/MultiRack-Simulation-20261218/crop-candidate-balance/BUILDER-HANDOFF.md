# Crop Tree candidate balance

Builder on `feat/multi-2d-crop-candidate-balance-20261218`. Base `4a8786bad1482feb60e3abf364122dad0ccfc4a5`, project context `9d69b0eaee81f1d222ff6c139ecb2ab885afde1d`.

## Audit before selection changes

I inspected the actual starter (seed 20261130) and Working Mixed Forest preset (seed 20261202) with no orders or marks, at creation and after five annual advances. I compared the assessment, pocket drops and fallback promotions against living neighbours in the shared horizontal frame. The approximate 20 vs 26 cm report has no supplied ID. The following are measured examples of the mechanism.

* Scenario 1, Year 0. MA-A-0118 (17.30 cm, ClassA, Subdominant) was 7.34 m from pocket leader MA-A-0092. The 7 m fallback promoted it. Clean MA-A-0110 (23.60 cm, ClassA, CoDominant) just 3.03 m away had lost to that leader at 4.87 m. MA-A-0124 (22.20 cm, ClassA, CoDominant) at 3.12 m missed the 22.50 cm cut. Both stronger stems already had radial cover. MA-A-0122 (21.20 cm, ClassC, CoDominant) at 3.35 m really had coarse branching.
* Scenario 2, Year 0. MA-A-0019 (24.00 cm, ClassA, Subdominant) was a fallback beside MA-A-0013 (26.60 cm, ClassC, CoDominant) 1.75 m away. The latter meets the 26.60 cm diameter cut but has coarse branching and belongs on the Habitat shortlist. The existing tree diagnostic carries that note through the view API. Separately, MA-A-0176 (28.00 cm, ClassA, CoDominant) and MA-A-0179 (31.20 cm, ClassA, Dominant) were both pocket selections, 2.64 m apart. The separate Scenario 2 display rule hides MA-A-0019 and MA-A-0176.
* Scenario 2, Year 5. MA-A-0198 (21.54 cm, ClassA, Subdominant) was a fallback despite MA-A-0206 (27.54 cm) at 2.48 m and MA-A-0193 (28.04 cm) at 2.85 m, both ClassA CoDominant below the 29.11 cm cut. MA-B-0100 (25.03 cm, ClassA, Subdominant) was a fallback 3.06 m from MA-B-0109 (30.50 cm, ClassA, CoDominant), dropped by MA-B-0121. No mark or Fell exclusion caused these cases.

The baseline Release UI and Debug Core test builds had zero warnings and errors. Core passed 507/507. With the new tests and unchanged Core, four checks failed as intended. Scenario 1 had two local bypass pairs at Year 0, Scenario 2 had zero at Year 0 and three at Year 5. The respective Year 0 counts of empty sliding windows with a safe option were 66 and 166. No window lacked a safe stem.
