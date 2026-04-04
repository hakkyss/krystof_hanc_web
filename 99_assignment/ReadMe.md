# Feedback

Comment

There is fairly good analytical work hidden under a pile of irrelevant or otherwise messy code in this essay. There are two main problems with it. First, a technical one: the notebook is not reproducible because you have not attached the data you are using. Given that the data are of your choice, you cannot expect us to find them ourselves online. No links were provided either. Second, the issue is related to presentation. The notebook is a mess, and I would be eternally ashamed if I submitted something that looked like this. Luckily for you, the marking rubric does not allow me to reject it due to lack of "presentability". Detailed reasoning for point deductions is below.

Checklist:

- [x] Contents matches the requirements
- [x] Word count is within the expected range
- [ ] Code runs as expected
- [ ] Code is well documented
- [x] Outputs have proper interpretation
- [x] Markdown formatting is correct
- [x] Code is correct
- [ ] Code follows the best practices
- [ ] Code showcases advanced skills
- [x] Code extends the functionality provided to the student

Point deductions:

- 10 for non-reproducible code. The notebook requires data from Barcelona's Open Data Portal (probably) which was not fetched online nor was provided as part of the submission. I had to manually go to the portal and download it myself to be able to execute the code.
- 2 for unused imports (e.g. `mapclassify`, `load_google_font`)
- 2 for code organisation - all imports should be on top.
- 10 for notebook organisation - this honestly looks like a draft that someone was supposed to clean before submitting. There's a lot of unnecessary cells with no documentation whatsoever and the "essay" component of the notebook, which should be a primary component, is lost in the noise of irrelevant code.
- 5 for code documentation - that practially does not exist, besides a few random comments.
- 5 for issues in figures - in Moran plots, the labels are overlapping or floating in weird locations, in choropleths the background behind the histogram hides portions of geometry, pariplots have overlapping labels.
- 2 for usage plt.show() which is not needed in notebooks


Marking:

- Score: 40 / 76
- Points from exercises: 18
- Total: 58
- Grade: 2
