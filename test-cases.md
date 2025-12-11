# Test Cases for Text2LaTeX

## Mathematical Symbols
- alpha
- beta
- gamma
- delta
- epsilon
- theta
- lambda
- mu
- sigma
- phi
- omega
- pi
- infinity

## Fractions
- fraction 1 over 2
- fraction x over y
- fraction a plus b over c

## Simple Expressions
- x squared
- x cubed
- y squared
- square root of 4
- cube root of 8
- exponential x
- logarithm of x
- natural log of x

## Trigonometric Functions
- sin of x
- cos of theta
- tan of alpha

## Calculus
- integral of x
- derivative of x
- partial derivative of f with respect to x
- limit as x approaches 0 of f(x)
- sum from n equals 1 to infinity of 1 over n
- product from i equals 1 to n of x_i

## Matrices and Vectors
- vector v
- matrix with 1 2 3 4

## Mixed Content
- John has $50. If he spends \(2x + 5\) dollars, where \(x = 10\), how much does he have left?
- Explain the properties of the matrix [1 2; 3 4] and its determinant { \det \begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix} = 1 \cdot 4 - 2 \cdot 3 = -2 }

## Evaluation Pipeline
- Let a = 5, b = 3. Calculate a + b * 2.
- Define r = 10. The area of a circle is πr².
- Set x = 4, y = 7. Solve x² + y = ?
- Given n = 5, compute n! (factorial).
- Define p = 3.14, r = 5. The circumference is 2πr.

## Markdown with Math

### Mathematics Document

This is a test of **bold text** and *italic text*.

Here is an inline math expression: [x^2 + y^2 = r^2]

And a display math expression:
{ \int_{-\infty}^{\infty} e^{-x^2} dx = \sqrt{\pi} }

#### Tables

| Expression | LaTeX |
|------------|-------|
| Sum | {\sum_{i=1}^{n} i} |
| Product | {\prod_{i=1}^{n} x_i} |

#### Images

![Sample Image](https://via.placeholder.com/150) (Note: Images require valid URLs)

## Complex Expressions

- the integral of x squared from 0 to infinity
- a 2 by 2 matrix with 1, 2, 3, 4
- partial derivative of f with respect to x
- limit as n approaches infinity of 1 over n
